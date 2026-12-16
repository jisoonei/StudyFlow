const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('./load-typescript.cjs')
const { remaining, studyKey, nextEntry, due, identity, validEntry } = load('../src/lib/schedule.ts')
const alarm = {title:'复习',when:'09:00'}
test('daily catch-up expires at 30 minutes and respects creation, pause and per-entry deduplication',()=>{
  const now = new Date(2026,11,15,9,29,59)
  const other = {...alarm,taskId:5}
  const future = {...alarm,created:now.getTime()}
  assert.deepEqual(due([alarm,other,future,{...alarm,paused:true}],now,[identity(other)]),[alarm])
  assert.deepEqual(due([alarm],new Date(+now+1000),[]),[])
  assert.deepEqual(due([alarm],new Date(2026,11,16,8,59),[]),[])
  assert.notEqual(studyKey('甲',true),studyKey('乙',true))
  assert.notEqual(studyKey('甲',true),studyKey('甲',false))
})
test('local dates, leap year, year rollover and nearest active reminder',()=>{
  const now = new Date(2027,11,31,18)
  const exam = {title:'考试',when:'2028-01-01'}
  assert.equal(remaining(exam,now),'还有 1 天')
  assert.equal(remaining(exam,new Date(2028,0,1)),'就是今天')
  assert.equal(nextEntry([exam],true,new Date(2028,0,2)),undefined)
  assert.equal(nextEntry([alarm,{...alarm,when:'18:01',paused:true}],false,now),alarm)
  assert.equal(validEntry({...exam,when:'2027-02-29'},true),false)
  assert.equal(validEntry({...exam,when:'2028-02-29'},true),true)
  assert.equal(validEntry({...alarm,when:'25:00'},false),false)
})
test('a cold restart preserves paused timer and a pending save keeps the original task link',async()=>{
  const memory = new Map()
  const taro = {getStorageSync:k=>memory.get(k),setStorageSync:(k,v)=>memory.set(k,v),removeStorageSync:k=>memory.delete(k),switchTab:async()=>{},showToast:()=>{}}
  const deps = {'@tarojs/taro':{default:taro}}
  const timer = ()=>load('../src/lib/timerRecovery.ts',deps)
  const paused = {kind:'focus',timer:{clientId:'test',mode:'free',description:'',targetSec:null,accumulatedSec:75,resumedAt:null}}
  timer().storeTimer('甲',paused)
  const t=timer()
  assert.deepEqual(t.snapshot('甲'),paused)
  assert.equal(t.snapshot('乙'),null)
  const {openFocus}=load('../src/lib/openFocus.ts',{...deps,'./timerRecovery':t,'./focusTask':{focusTaskKey:()=> 'link'},'../api/client':{api:{listTasks:async()=>[{id:2,title:'B'}]}}})
  memory.set('link',{id:1,title:'A'})
  await openFocus('甲',2)
  assert.equal(memory.get('link').id,1)
  const clear=t.checkpoint('甲',paused)
  assert.equal(t.snapshot('甲'),null)
  await openFocus('甲',2)
  assert.equal(memory.get('link').id,1)
  clear()
  await openFocus('甲',2)
  assert.equal(memory.get('link').id,2)
})
test('a pin wins until its date passes, then resume nearest future countdown',()=>{
  const now = new Date(2026,11,16,18)
  const near = {title:'甲',when:'2026-12-17'}
  const later = {title:'乙',when:'2026-12-25',pinned:true}
  assert.equal(nextEntry([near,later],true,now),later)
  assert.equal(nextEntry([near,{...later,when:'2026-12-15'}],true,now),near)
})
