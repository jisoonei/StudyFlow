// Run a copy of the checker against temporary bundles, never mutate dist.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

function fixture(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-pack-'))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  const dist = path.join(tmp, 'dist')
  const checker = path.join(tmp, 'tests', 'check-package.cjs')
  fs.mkdirSync(path.dirname(checker))
  fs.copyFileSync(path.join(__dirname, 'check-package.cjs'), checker)
  const put = (name, body) => {
    const file = path.join(dist, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, body)
  }
  const pages = ['index','plans','focus','profile','login','collections','assistant','history','hub']
    .map(n => 'pages/' + n + '/index')
  for (const p of pages) for (const ext of ['js', 'json', 'wxml']) put(p + '.' + ext, '{}')
  const app = { pages, tabBar: { list: [0,1,7,6,3].map(i => pages[i]).map(pagePath => ({ pagePath })) } }
  put('app.json', JSON.stringify(app))
  put('project.config.json', JSON.stringify({ appid: 'wx' + 'a'.repeat(16), setting: { urlCheck: true } }))
  put('app.js', 'wx.cloud.callContainer({})')
  function check(blocks, env) {
    const r = spawnSync(process.execPath, env ? [checker, '--release',dist] : [checker], { encoding: 'utf8',env:env||{} })
    assert.equal(r.status, blocks.length ? 1 : 0, r.stderr)
    const out = JSON.parse(r.stdout)
    assert.deepEqual(out.blocks.sort(), blocks.sort())
    assert.equal(out.release, 'requires_manual_verification')
  }
  return { put, app, check }
}

test('clean static result still requires manual verification', t => fixture(t).check([]))
test('loopback in single quotes, IPv6, or JSON', t => {
  const { put, check } = fixture(t)
  for (const s of ["'http://127.0.0.2'", "'http://localhost'", "'http://[::1]:8000'"]) {
    put('common.js', s)
    check(['local_api_reference'])
  }
  put('common.js', '')
  put('config.json', JSON.stringify({ base: 'http://localhost:8000' }))
  check(['local_api_reference'])
})
test('environment file, extra page and JSON-only marker block the build', t => {
  const { put, app, check } = fixture(t)
  put('.env.production', '')
  app.pages.push('pages/extra/index')
  put('app.json', JSON.stringify(app))
  put('app.js', '')
  put('config.json', '{"callContainer":true}')
  check(['review_packaged_files', 'pages_changed', 'no_callContainer_marker'])
})
test('release checks configured identity and environment, rejects preview and inert SDK marker', t => {
  const {put,check} = fixture(t)
  const env = {SF_WECHAT_APPID:'wx'+'a'.repeat(16),TARO_APP_CLOUD_ENV:'qa-env',TARO_APP_CLOUD_SERVICE:'qa-service'}
  check(['container_config_unconfirmed'],env)
  put('common.js', 'wx.cloud.callContainer({config:{env:"qa-env"},path:"/api/v1",header:{"X-WX-SERVICE":"qa-service"}})')
  check([],env)
  check(['appid_mismatch','container_config_unconfirmed'],{...env,SF_WECHAT_APPID:'other',TARO_APP_CLOUD_ENV:'other'})
  for(const value of ['sf_preview_v1_data','offline-service','offline-fixture']){
    put('data.js',value)
    check(['preview_or_fixture'],env)
  }
})

test('direct ECS requires the production API, correct tabs and release identity', t=>{
  const {put,check,app}=fixture(t)
  const env={SF_WECHAT_APPID:'wx'+'a'.repeat(16),TARO_APP_TRANSPORT:'direct',TARO_APP_API_BASE:'https://api.linnai.online'}
  check(['direct_api_unconfirmed'],env)
  put('common.js','"https://api.linnai.online";"/v1/organizer";"/auth/login"')
  check([],env)
  check(['direct_api_unconfirmed'],{...env,TARO_APP_API_BASE:'https://other.invalid'})
  app.tabBar.list.reverse()
  put('app.json',JSON.stringify(app))
  check(['tabs_changed'],env)
})
