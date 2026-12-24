const assert = require('node:assert/strict')
const test = require('node:test')
const load = require('./load-typescript.cjs')
const {suggest} = load('../src/lib/coach.ts',{'./focusItems':load('../src/lib/focusItems.ts'),'./study':load('../src/lib/study.ts')})
const at = Date.parse('2026-12-14T00:10:00+08:00')
const task = (id,title,plannedMinutes)=>({id,title,plannedMinutes,status:'todo'})
const math = task(1,'数学',40), english = task(2,'单词',15)
function ask(q,context,api={},now=at,owner='a',timer=null){
  return suggest(q,owner,context,{listTasks:async()=>[math,english],...api},{clock:()=>now,timer:()=>timer})
}
test('budget, light, exact preference, duplicate, ambiguous input',async()=>{
  const plan=async q=>(await ask(q)).reply
  assert.deepEqual((await plan('60分钟安排两项')).tasks.rows.map(t=>t.id),[1,2])
  assert.equal((await plan('我累了，帮我安排45分钟')).tasks.rows[0].id,2)
  assert.equal((await plan('安排45分钟，优先单词')).tasks.rows[0].id,2)
  assert.equal((await plan('我有１５分钟')).tasks.rows[0].id,2)
  for (const q of ['安排10到20分钟','安排0分钟','我有-1分钟','我有15分钟或20分钟','安排三项','安排5分钟','安排45分钟优先物理'])assert.equal((await plan(q)).tasks,undefined)
  const duplicate=await ask('安排45分钟，优先数学',undefined,{listTasks:async()=>[math,{...math,id:3}]})
  assert.match(duplicate.reply.text,/同名/)
})
test('swap re-reads tasks, respects owner, expiry and turn cap',async()=>{
  const {context}=await ask('我有45分钟')
  const changed=await ask('换一个',context,{listTasks:async()=>[math,task(3,'阅读',20)]})
  assert.equal(changed.reply.tasks.rows[0].id,3)
  for(const [c,now,owner] of [[context,at+900000,'a'],[context,at,'b'],[{...context,turns:6},at,'a'],[context,at-1,'a']]){
    const next=await ask('换一个',c,{listTasks:()=>assert.fail('expired read')},now,owner)
    assert.equal(next.reply.tasks,undefined)
  }
})
test('Beijing midnight, corrections, invalid events, comparison and paused clock',async()=>{
  const day=86400000
  const rows=[{id:1,timestamp:at,duration:10},{id:2,timestamp:at-11*60000,duration:20},
    {id:3,timestamp:at,deletedAt:at,duration:30},{id:4,timestamp:at+1,duration:50}]
  const api={getSessions:async()=>rows,listTasks:async()=>[{...math,status:'done',completedAt:at,actualMinutes:90},english]}
  const {reply}=await ask('今日复盘',undefined,api,at,'a',{kind:'focus',timer:{resumedAt:null,accumulatedSec:70,targetSec:null}})
  assert.match(reply.text,/已保存 10 分钟.*完成 1 项.*1 项待办.*已暂停.*未计入/)
  assert.match((await ask('近七天变化',undefined,api)).reply.text,/30 分钟.*不足/)
  rows.push({id:5,timestamp:at-14*day,duration:30},{id:6,timestamp:at-7*day,duration:15})
  assert.match((await ask('近七天变化',undefined,api)).reply.text,/多 15 分钟/)
})
test('encouragement requires no data access',async()=>{
  assert.ok((await ask('鼓励我',undefined,{listTasks:()=>assert.fail()})).reply.text)
})
