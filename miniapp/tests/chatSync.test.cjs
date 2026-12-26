const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('./load-typescript.cjs')
const {chatSync} = load('../src/lib/chatSync.ts')
const turn = text => ({id:'thread',time:20,lines:[{type:'user',text}]})
const flush = () => new Promise(resolve => setImmediate(resolve))

test('offline restart and remote deletion never resurrect a stale thread',async()=>{
  let state, online=false, shown, writes=0
  const cloud={revision:5,epoch:1,threads:[]}
  const store={
    get:()=>structuredClone(state),
    put:p=>{state=structuredClone(p)},
    show:(rows,reset)=>{shown={rows,reset}},
    async call(method){
      if(!online)throw Error()
      if(method!=='GET')writes++
      return structuredClone(cloud)
    }
  }
  state={epoch:0,dirty:[]}
  chatSync(store).save(turn('旧记录'))
  await flush()
  assert.equal(state.dirty.length,1)
  online=true
  await chatSync(store).sync()
  assert.deepEqual(shown,{rows:[],reset:true})
  assert.equal(writes,0)
  assert.deepEqual(state,{epoch:1,dirty:[]})
})

test('edits during upload survive, clear offline persists and syncs after restart',async()=>{
  let state, shown, cloud={revision:0,epoch:0,threads:[]}, online=true, writes=0
  const store={
    get:()=>structuredClone(state),
    put:p=>{state=structuredClone(p)},
    show:rows=>{shown=rows},
    async call(method,suffix,payload){
      if(!online)throw Error()
      if(method==='PUT'){
        if(++writes===1)sync.save(turn('更新'))
        cloud={...payload,revision:cloud.revision+1}
      }
      if(method==='DELETE'){
        assert.match(suffix,/^\?revision=2&clearId=[a-z0-9]{1,32}$/)
        cloud={revision:3,epoch:1,threads:[]}
      }
      return structuredClone(cloud)
    }
  }
  const sync=chatSync(store)
  sync.save(turn('第一条'))
  await flush()
  assert.deepEqual(shown,[turn('更新')])
  online=false
  sync.clear()
  await flush()
  assert.ok(state.clear)
  online=true
  await chatSync(store).sync()
  assert.equal(state.epoch,1)
  assert.deepEqual(cloud.threads,[])
})

for(const [platform,root] of [['web','../../src/frontend/src/lib/'],['mini','../src/lib/']]){
  const syncFor=load(root+'chatSync.ts').chatSync
  test(platform+' clears stale edits on an intervening 409 without waiting for the next poll',async()=>{
    let state={epoch:0,dirty:[turn('旧消息')]}, shown, writes=0
    await syncFor({
      get:()=>state, put:v=>{state=v}, show:(threads,reset)=>{shown={threads,reset}},
      async call(method){
        if(method==='GET')return {revision:writes,epoch:writes,threads:[]}
        writes++
        throw Object.assign(Error('updated'),{status:409})
      }
    }).sync()
    assert.equal(writes,1)
    assert.deepEqual(shown,{threads:[],reset:true})
    assert.deepEqual(state,{epoch:1,dirty:[]})
  })

  test(platform+' preserves only new messages after a lost clear response and restart',async()=>{
    let state={epoch:0,dirty:[turn('旧记录')]}, deletes=0, online=true, shown, clearId
    const store={
      get:()=>structuredClone(state), put:v=>{state=structuredClone(v)}, show:v=>{shown=v},
      async call(method,suffix,body){
        if(!online) throw Error('offline')
        if(method==='GET')return {revision:4+deletes,epoch:deletes,threads:[],
          clearConfirmed:!!clearId && suffix==='?clearId='+clearId}
        if(method==='DELETE'){clearId=suffix.split('&clearId=')[1];deletes++;online=false;throw Error('lost response')}
        assert.equal(body.epoch,1)
        return {...body,revision:6}
      }
    }
    const sync=syncFor(store)
    sync.clear()
    await flush()
    sync.save(turn('新记录'))
    await flush()
    online=true
    await syncFor(store).sync()
    assert.equal(deletes,1)
    assert.deepEqual(shown,[turn('新记录')])
    assert.deepEqual(state,{epoch:1,dirty:[]})
  })
}

for(const root of ['../../src/frontend/src/lib/','../src/lib/']){
  const syncFor=load(root+'chatSync.ts').chatSync
  test(root+' an offline DELETE never claims another device’s clear',async()=>{
    let state={epoch:0,dirty:[]}, online=true, writes=0
    const sync=syncFor({
      get:()=>state, put:v=>{state=v}, show:()=>{},
      async call(method){
        if(!online)throw Error('offline')
        if(method==='DELETE'){online=false;throw Error('never delivered')}
        if(method==='PUT')writes++
        return {revision:1,epoch:state.clearId?1:0,threads:[],clearConfirmed:false}
      }
    })
    sync.clear()
    await flush()
    sync.save(turn('其他端清空前的消息'))
    await flush()
    online=true
    await sync.sync()
    assert.equal(writes,0)
    assert.deepEqual(state,{epoch:1,dirty:[]})
  })
  test(root+' repeated conflicts stop after three attempts and keep pending data',async()=>{
    let state={epoch:0,dirty:[turn('待发')]}, writes=0
    await syncFor({
      get:()=>state, put:v=>{state=v}, show:()=>{},
      async call(method){
        if(method==='GET')return {revision:writes,epoch:0,threads:[]}
        writes++
        throw Object.assign(Error('updated'),{status:409})
      }
    }).sync()
    assert.equal(writes,3)
    assert.deepEqual(state.dirty,[turn('待发')])
  })
}
