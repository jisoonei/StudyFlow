const test = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const js = ts.transpileModule(fs.readFileSync(require.resolve('../src/api/client.ts'),'utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
}).outputText
function setup(send) {
  const state = new Map([['sf_token','fake-token']])
  const calls = []
  let inits=0
  const wx = send && {cloud:{
    init({env}) { assert.equal(env,'qa-env'); inits++ },
    callContainer(opts) { calls.push(opts); return send(opts,state) }
  }}
  const taro = {
    request(){assert.fail('HTTP fallback')},
    getStorage:async ({key})=>({data:state.get(key)}),
    removeStorage:async ({key})=>state.delete(key)
  }
  const client={}
  new Function('exports','require','process','wx',js)(client,()=>({default:taro}),{env:{
    TARO_APP_TRANSPORT:'container',TARO_APP_CLOUD_ENV:'qa-env',TARO_APP_CLOUD_SERVICE:'qa-service'
  }},wx)
  return {...client,calls,state,inits:()=>inits}
}
test('runtime client uses one init and one v1 prefix, supports 204',async()=>{
  const c=setup(async opts=>({statusCode:opts.method==='DELETE'?204:200,data:[]}))
  await c.api.health()
  await c.api.listTasks({status:'todo',collectionId:2})
  assert.equal(await c.api.deleteTask(3),undefined)
  assert.equal(c.inits(),1)
  assert.deepEqual(c.calls.map(x=>x.path),['/api/v1/health','/api/v1/reliable/tasks?includeSubject=true&status=todo&collectionId=2','/api/v1/tasks/3'])
  assert.deepEqual(c.calls[1].header,{'Content-Type':'application/json','X-WX-SERVICE':'qa-service',Authorization:'Bearer fake-token'})
})
test('missing SDK, malformed status and timeout never dispatch via HTTP or repeat a write',async()=>{
  await assert.rejects(setup().api.health(),{status:0})
  await assert.rejects(setup(async()=>({statusCode:'200'})).api.health(),{status:0})
  const c=setup(async()=>{throw Error('timeout')})
  await assert.rejects(c.api.createTask({title:'test',plannedMinutes:5,clientRequestId:'550e8400-e29b-41d4-a716-446655440000'},'fake-token'),/timeout/)
  assert.equal(c.calls.length,1)
})
test('switching accounts during a request discards a stale 401, current 401 clears session',async()=>{
  const c=setup(async(_,state)=>{state.set('sf_token','other');return {statusCode:401}})
  await assert.rejects(c.api.me(),{stale:true})
  assert.equal(await c.getToken(),'other')
  await assert.rejects(c.api.me(),{status:401})
  assert.equal(await c.getToken(),'')
})
test('a delayed WeChat code cannot bind to a different session', async()=>{
  const c=setup(async()=>({statusCode:200,data:{username:'alice'}}))
  c.state.set('sf_token','other')
  await assert.rejects(c.api.bindWechat('late-code','fake-token'),{stale:true})
  assert.equal(c.calls.length,0)
  await c.api.bindWechat('fresh-code','other')
  assert.equal(c.calls[0].header.Authorization,'Bearer other')
})
