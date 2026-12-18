// Test double for the Taro boundary. No SDK, socket or production URL.
const ts = require('typescript')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const input = require('node:readline').createInterface({ input: process.stdin })
const lines = input[Symbol.asyncIterator]()
const storage = new Map()
let loseReply = false
let beforeReply
async function request({ url, method, data, header }) {
  process.stdout.write(JSON.stringify({ url, method, data, header }) + '\n')
  const { value, done } = await lines.next()
  assert(!done)
  const response = JSON.parse(value)
  if (loseReply) {
    loseReply = false
    assert.equal(response.statusCode, 201)
    throw Error('lost response')
  }
  if (beforeReply) {
    const run = beforeReply
    beforeReply = undefined
    await run()
  }
  return response
}
function containerDouble() {
  let initialized = false
  return {
    init(config) {
      assert.equal(initialized, false)
      assert.equal(config.env, 'offline-fixture')
      initialized = true
    },
    async callContainer({ config, path, method, header, data, timeout }) {
      assert(initialized)
      assert.equal(config.env, 'offline-fixture')
      assert.equal(header['X-WX-SERVICE'], 'offline-service')
      assert.equal(header['Content-Type'], 'application/json')
      assert.equal(timeout, 10000)
      assert.match(path, /^\/api\/v1\/(?!v1\/)/)
      const url = 'https://fixture.invalid' + path
      return request({ url, method, data, header })
    }
  }
}
const container = process.argv.includes('--container')
const taro = {
  request: container ? () => assert.fail('no direct fallback') : request,
  getStorage: async ({ key }) => ({ data: storage.get(key) }),
  setStorage: async ({ key, data }) => storage.set(key, data),
  removeStorage: async ({ key }) => storage.delete(key)
}
const source = fs.readFileSync(require.resolve('../src/api/client.ts'), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
})
const client = {}
new Function('exports', 'require', 'process', 'wx', compiled.outputText)(client, name => {
  assert.equal(name, '@tarojs/taro')
  return { default: taro }
}, { env: {
  TARO_APP_API_BASE: 'https://fixture.invalid', TARO_APP_TRANSPORT: container ? 'container' : 'direct',
  TARO_APP_CLOUD_ENV: 'offline-fixture', TARO_APP_CLOUD_SERVICE: 'offline-service'
} }, { cloud: containerDouble() })

async function run() {
  const { api, setSession, clearSession, getUsername } = client
  const credentials = JSON.parse((await lines.next()).value)
  const a = await api.login(credentials.username, credentials.password)
  await setSession(a.token, a.username)
  assert.equal((await api.bindWechat('bind-a')).username, a.username)
  await clearSession()
  const linked = await api.wechatLogin('login-a')
  assert.equal(linked.isNew, false)
  assert.equal(linked.username, a.username)
  await setSession(linked.token, linked.username)
  const todo = await api.listTasks({ status: 'todo' })
  assert.deepEqual(todo.map(t => t.title), ['网页任务'])
  const id = todo[0].id
  await api.completeTask(id, 120)
  await assert.rejects(api.completeTask(id, 120), { status: 400 })
  const { taskRequestId } = require('./load-typescript.cjs')('../src/lib/taskWrite.ts')
  const data = { title:'小程序任务', plannedMinutes:10, clientRequestId:taskRequestId() }
  const create = () => api.createTask(data, linked.token)
  loseReply = true
  await assert.rejects(create(), /lost response/)
  const created = await create()
  assert.equal(await create(), created)
  await assert.rejects(api.createTask({...data,title:'变更'}, linked.token), {status:409})
  const drafts = () => api.listTasks({status:'todo'})
  const original = await drafts()
  assert.equal(original.length, 1)
  const version = original[0].version
  assert.ok(version)
  await assert.rejects(api.updateTask(created,{title:'过期草稿',expectedVersion:version},linked.token), {status:409})
  const [current] = await drafts()
  assert.equal(current.title, '网页修改')
  assert.notEqual(current.version,version)
  await api.updateTask(created,{title:data.title,expectedVersion:current.version},linked.token)
  await assert.rejects(api.createTask(data, 'expired'),{stale:true})
  const save = () => api.addSession(null, 3, null, 'offline-04b')
  loseReply = true
  await assert.rejects(save(), /lost response/)
  const retry = await save()
  const summary = await api.getDashboardSummary()
  assert.equal(summary.todayMinutes, 5)
  assert.equal(summary.doneToday, 1)
  const events = await api.getSessions()
  assert.equal(events.length, 2)
  assert(events.some(e => e.id === retry && e.duration === 3))
  await clearSession()
  const b = await api.wechatLogin('login-b')
  assert.equal(b.isNew, true)
  assert.notEqual(b.username, a.username)
  await setSession(b.token, b.username)
  assert.equal((await api.getDashboardSummary()).todayMinutes, 0)
  assert.deepEqual(await api.listTasks(), [])
  assert.deepEqual(await api.getSessions(), [])
  await assert.rejects(api.deleteTask(created), { status: 404 })
  await assert.rejects(api.bindWechat('conflict-a'), { status: 409 })
  await setSession('expired', a.username)
  beforeReply = () => setSession(b.token, b.username)
  await assert.rejects(api.me(), { stale: true })
  assert.equal((await api.me()).username, b.username)
  await setSession('expired', b.username)
  await assert.rejects(api.me(), { status: 401 })
  assert.equal(await getUsername(), '')
}
run().catch(e => { console.error(e.stack); process.exitCode = 1 }).finally(() => input.close())
