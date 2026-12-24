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
        assert.equal(suffix,'?revision=2')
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
