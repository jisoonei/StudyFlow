// Static check of the compiled WeChat output only. Never uploads a build.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../dist')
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
  'subjects',
  'history'
].map((name) => 'pages/' + name + '/index')
if (JSON.stringify(app.tabBar.list.map((x) => x.pagePath)) !== JSON.stringify(expected.slice(0, 4)))
  blocks.add('tabs_changed')
for (const page of expected) {
  if (
    !app.pages.includes(page) ||
    ['js', 'wxml', 'json'].some((ext) => !fs.existsSync(path.join(root, page + '.' + ext)))
  )
    blocks.add('missing_page')
}
if (!/^wx[0-9a-f]{16}$/i.test(project.appid || '')) blocks.add('unverified_appid')
if (project.setting?.urlCheck !== true) blocks.add('domain_validation_not_enabled')
let bytes = 0
let container = false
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
    if (/\.(env|pem|key|map)$/i.test(f.name)) blocks.add('review_packaged_files')
    if (!f.name.endsWith('.js')) continue
    const js = fs.readFileSync(file, 'utf8')
    if (/https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?:[:/"]|$)/i.test(js))
      blocks.add('local_api_reference')
    if (js.includes('callContainer')) container = true
  }
}
inspect(root)
if (!container) blocks.add('no_callContainer_marker')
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
