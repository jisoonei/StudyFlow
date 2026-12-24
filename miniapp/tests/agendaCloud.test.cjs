const test=require('node:test')
const assert=require('node:assert/strict')
const load=require('./load-typescript.cjs')
const sched=load('../src/lib/schedule.ts')
const logic=load('../src/lib/organizerMerge.ts')
const memory=new Map()
const taro={getStorageSync:k=>structuredClone(memory.get(k)),setStorageSync:(k,v)=>memory.set(k,structuredClone(v)),eventCenter:{trigger(){}}}
const loadCache=()=>load('../src/lib/localAgenda.ts',{'@tarojs/taro':{default:taro},'./schedule':sched,'./organizerMerge':logic})
const {cacheFor,accept,updateAgenda,readAgenda}=loadCache()
const one={id:'one',time:'08:00',date:'2026-12-20',enabled:true,title:'会议',message:'明细',days:[],link:{kind:'focus',minutes:null,mode:'free',description:'完整'}}
test('offline import survives restart; preserve web-only fields, account isolation and in-flight edits',()=>{
  memory.set(sched.studyKey('A',false),[{when:'09:00',title:'跑步',taskId:8}])
  const old=cacheFor('A')
  assert.deepEqual(loadCache().cacheFor('A'),old)
  assert.deepEqual(old.local.reminders[0].link,{kind:'task',taskId:8,owner:'A'})
  const remote={...logic.empty,reminders:[one]}
  const saved=logic.merge(old.base,old.local,remote).data
  updateAgenda('A',true,()=>[{when:'2027-01-01',title:'新年',pinned:true}])
  accept('A',old,saved)
  assert.equal(readAgenda('A',true)[0].pinned,true)
  assert.equal(readAgenda('A',false).length,2)
  assert.equal(readAgenda('B',false).length,0)
  updateAgenda('A',false,rows=>rows.map(e=>({...e,paused:true})))
  assert.deepEqual(cacheFor('A').local.reminders[0],{...one,enabled:false})
  const copy=cacheFor('A')
  assert.equal(logic.merge(copy.base,copy.local,{...remote,reminders:[{...one,title:'冲突'},saved.reminders[1]]}).conflicts.length,1)
  updateAgenda('A',false,()=>[])
  assert.deepEqual(cacheFor('A').local.reminders,[])
})
test('one-off, weekday, snooze and expired alarms do not turn into daily reminders',()=>{
  const e={title:'会议',when:'08:00',rule:one}
  const now=new Date(2026,11,21,8,1)
  assert.equal(sched.nextEntry([e],false,now),undefined)
  const weekly={...e,rule:{...one,date:undefined,days:['周二']}}
  assert.equal(sched.alarmLabel(weekly,now),'明天 08:00')
  assert.deepEqual(sched.due([weekly,e],now,[]),[])
  assert.equal(sched.due([{...e,rule:{...one,snoozeAt:+now}}],now,[]).length,1)
})
