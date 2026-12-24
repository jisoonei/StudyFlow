// Static check of the compiled WeChat output only. Never uploads a build.
const fs = require('node:fs')
const path = require('node:path')
const strict = process.argv[2] === '--release'
if (process.argv[2] && !strict) throw Error('Unexpected argument')
const root = strict && process.argv[3] ? path.resolve(process.argv[3]) : path.resolve(__dirname, '../dist')
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'))
const app = read('app.json')
const project = read('project.config.json')
const blocks = new Set()
const expected = [
  'index',
  'plans',
  'focus',
  'profile',
  'login',
  'collections',
  'assistant',
  'history',
  'hub'
].map((name) => 'pages/' + name + '/index')
if (JSON.stringify(app.tabBar.list.map((x) => x.pagePath)) !== JSON.stringify([0,1,7,6,3].map(i => expected[i])))
  blocks.add('tabs_changed')
if (JSON.stringify(app.pages) !== JSON.stringify(expected)) blocks.add('pages_changed')
for (const page of expected) {
  if (
    !app.pages.includes(page) ||
    ['js', 'wxml', 'json'].some((ext) => !fs.existsSync(path.join(root, page + '.' + ext)))
  )
    blocks.add('missing_page')
}
if (!/^wx[0-9a-f]{16}$/i.test(project.appid || '')) blocks.add('unverified_appid')
if (project.setting?.urlCheck !== true) blocks.add('domain_validation_not_enabled')
if (strict && project.appid !== process.env.SF_WECHAT_APPID) blocks.add('appid_mismatch')
let matched = false
let bytes = 0
let container = false
const direct = process.env.TARO_APP_TRANSPORT === 'direct'
const production = 'https://api.linnai.online'
let httpsApi = false
function inspect(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, f.name)
    if (f.isDirectory()) {
      inspect(file)
      continue
    }
    if (!f.isFile()) {
      blocks.add('unexpected_file_type')
      continue
    }
    bytes += fs.statSync(file).size
    if (/(?:^|\.)env(?:\.|$)|\.(pem|key|map|p12|pfx)$/i.test(f.name)) blocks.add('review_packaged_files')
    if (!/\.(js|json)$/i.test(f.name)) continue
    const js = fs.readFileSync(file, 'utf8')
    if (/https?:\/\/(?:localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])(?=[:/?#"'\x60\s]|$)/i.test(js))
      blocks.add('local_api_reference')
    if (/sf_preview_v1_|offline-fixture|offline-service/.test(js)) blocks.add('preview_or_fixture')
    if (f.name.endsWith('.js') && (js.includes(JSON.stringify(production)) || js.includes("'"+production+"'")) &&
        js.includes('/v1/organizer') && js.includes('/auth/login')) httpsApi = true
    if (f.name.endsWith('.js') && js.includes('callContainer')) {
      container = true
      const expected = [process.env.TARO_APP_CLOUD_ENV, process.env.TARO_APP_CLOUD_SERVICE]
      if (expected.every(v => v && /^[a-z0-9][a-z0-9-]*$/.test(v) &&
          !v.startsWith('offline-') && (js.includes(JSON.stringify(v)) || js.includes("'" + v + "'"))) &&
          js.includes('X-WX-SERVICE') && js.includes('/api/v1')) matched = true
    }
  }
}
inspect(root)
if (direct) {
  if (!httpsApi || process.env.TARO_APP_API_BASE !== production) blocks.add('direct_api_unconfirmed')
} else {
  if (strict && !matched) blocks.add('container_config_unconfirmed')
  if (!container) blocks.add('no_callContainer_marker')
}
if (bytes > 2 * 1024 * 1024) blocks.add('over_project_size_target')
console.log(
  JSON.stringify({
    bytes,
    pages: app.pages.length,
    tabs: app.tabBar.list.length,
    blocks: [...blocks],
    release: 'requires_manual_verification'
  })
)
if (blocks.size) process.exitCode = 1
