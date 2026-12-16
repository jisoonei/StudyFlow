// Produce a local candidate only. Never change the developer project or upload it.
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const root = path.resolve(__dirname, '..')
const { SF_WECHAT_APPID: appid, TARO_APP_CLOUD_ENV: env, TARO_APP_CLOUD_SERVICE: service } = process.env
if (!/^wx[0-9a-f]{16}$/.test(appid || '') ||
    ![env, service].every(v => v && /^[a-z0-9][a-z0-9-]*$/.test(v) && !v.startsWith('offline-')) ||
    process.env.TARO_APP_API_BASE || !process.argv[2]) {
  throw Error('Expected AppID, container environment, service and new output path. Remove direct API base.')
}
const dest = path.resolve(process.argv[2])
if (fs.existsSync(dest)) throw Error('Output path already exists')
const tmp = fs.mkdtempSync(path.join(root, '../sfrelease-'))
try {
  for (const item of ['src','config','tsconfig.json','babel.config.js','package.json']) {
    fs.cpSync(path.join(root,item),path.join(tmp,item),{recursive:true})
  }
  fs.symlinkSync(path.join(root,'node_modules'),path.join(tmp,'node_modules'),'junction')
  const project = JSON.parse(fs.readFileSync(path.join(root,'project.config.json'),'utf8'))
  project.appid = appid
  project.setting.urlCheck = true
  fs.writeFileSync(path.join(tmp,'project.config.json'),JSON.stringify(project))
  const opts = { cwd:tmp, stdio:'inherit', env:{...process.env, TARO_APP_TRANSPORT:'container'} }
  for (const task of ['typecheck','build:weapp']) execFileSync('npm',['run',task],opts)
  const dist = path.join(tmp,'dist')
  execFileSync(process.execPath,[path.join(root,'tests/check-package.cjs'),'--release',dist],opts)
  fs.cpSync(dist,dest,{recursive:true,errorOnExist:true,force:false})
} finally {
  fs.rmSync(tmp,{recursive:true,force:true})
}
