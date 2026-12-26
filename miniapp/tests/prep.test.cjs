const test=require('node:test')
const assert=require('node:assert/strict')
const load=require('./load-typescript.cjs')
const study=load('../src/lib/study.ts')
const {bounds,report,iso,parseDay,change,duration}=load('../src/lib/prep.ts',{'./study':study,'./focusItems':load('../src/lib/focusItems.ts')})
const today=parseDay('2026-12-20'),day=86400000,now=today*day
const subjects=[{id:1,name:'计网',color:'#CDB8F5'}]
const row=(id,duration,days=0)=>({id,duration,timestamp:now-days*day,subjectId:1})
test('10 calendar days, six study days, thirty hours',()=>{
  const events=Array.from({length:6},(_,i)=>row(i,300,i))
  const {rows}=study.summarize([...events,{...row(7,11),deletedAt:now},row(8,12,-1),row(9,0)],now)
  const r=report(rows,subjects,today-9,today)
  assert.deepEqual([r.total,r.active,r.avg,r.activeAvg,r.count],[1800,6,180,300,6])
  assert.equal(duration(1800),'30小时')
})
test('Beijing midnight, corrected events, unknown subjects and no task double count',()=>{
  const rows=study.summarize([{...row(1,23),occurredAt:now-28800001},{...row(2,61),taskId:2,subjectId:null,timestamp:now-28800000},{...row(3,18),subjectId:8}],now).rows
  const r=report(rows,subjects,today,today)
  assert.deepEqual([r.total,r.hours[23],r.hours[7],r.groups.length],[79,60,18,2])
  assert.equal(r.groups.reduce((s,x)=>s+x.minutes,0),r.total)
  assert.equal(report(rows,subjects,today-4,today-2).count,0)
})
test('partial months, Monday boundary and leap dates',()=>{
  const d=parseDay('2024-02-29')
  assert.equal(parseDay('2025-02-29'),null)
  assert.equal(iso(d),'2024-02-29')
  assert.deepEqual(bounds('月',d,0,0,today),{from:d-28,to:d})
  assert.deepEqual(bounds('周',today,0,0,today),{from:today-6,to:today})
  assert.deepEqual(bounds('月',today,0,0,today),{from:today-19,to:today})
})
test('50k rows across years conserve totals and bounded bins',()=>{
  const rows=study.summarize(Array.from({length:50000},(_,i)=>row(i,17,i%1601)),now).rows
  for(const n of [1,7,31,32,106,365,731,1601]){
    const r=report(rows,subjects,today-n+1,today)
    assert.equal(r.bins.reduce((s,b)=>s+b.minutes,0),r.total)
    assert.equal(r.hours.reduce((s,m)=>s+m,0),r.total)
    assert.ok(r.bins.length<=31)
    assert.equal(r.bins[0].from,today-n+1)
    assert.equal(r.bins.at(-1).to,today)
  }
})
test('comparison excludes the unfinished day and respects chosen start',()=>{
  const rows=study.summarize([row(1,1000),row(2,50,7),row(3,20,8),row(4,4,14)],now).rows
  assert.match(change(rows,subjects,today-14,today),/多26分钟/)
  assert.equal(change(rows,subjects,today-13,today),null)
})
test('item colors never depend on group, period or rank',()=>{
  const data=[{...row(1,40),subjectId:null,taskId:1,title:'计网',collectionId:2},{...row(2,8),subjectId:null,taskId:2,title:'系统',collectionId:2},{...row(3,50,1),subjectId:null,taskId:2,title:'系统',collectionId:3}]
  const {rows}=study.summarize(data,now)
  const day=report(rows,subjects,today,today).groups
  const week=report(rows,subjects,today-6,today).groups
  assert.deepEqual(day.map(x=>x.name),['计网','系统'])
  assert.equal(week[0].minutes,58)
  assert.equal(day[1].color,week[0].color)
  assert.equal(day[0].color,week[1].color)
  assert.notEqual(day[0].color,day[1].color)
})
test('same display name across tasks, groups and legacy records shares a slice and drill-down',()=>{
  const tasks=[{id:1,title:'计网来听课'},{id:2,title:' 计网来听课 '}]
  const data=[45,37,25,3,1].map((duration,i)=>({
    ...row(i+1,duration,i===0?1:0),subjectId:null,taskId:i+1,collectionId:i+5,
    title:[null,'计网来听课','计网来听课','背单词','计算机网络'][i]
  }))
  const {rows}=study.summarize(data,now)
  const r=report(rows,subjects,today-6,today,tasks)
  assert.deepEqual([r.count,r.total,r.groups.length],[5,111,3])
  const first=r.groups[0]
  assert.deepEqual([first.name,first.minutes,first.count],['计网来听课',107,3])
  assert.deepEqual(first.records.map(e=>e.duration).sort((a,b)=>b-a),[45,37,25])
  const one=report(rows,subjects,today,today,tasks).groups[0]
  assert.deepEqual([one.minutes,one.count,one.color],[62,2,first.color])
  const legacy=study.summarize([row(9,3),{...row(10,5),taskId:12,title:'计网'}],now)
  assert.equal(report(legacy.rows,subjects,today,today).groups.length,1)
})
const {syncStart}=load('../src/lib/focusStart.ts')
test('daily history resolves the same task, free-focus and legacy names as the pie',()=>{
  const {itemNames}=load('../src/lib/focusItems.ts')
  const name=itemNames(subjects,[{id:7,title:'计网'}])
  assert.equal(name({notes:'自由专注： 计网 '}),'计网')
  assert.equal(name({taskId:7,title:'旧标题'}),'旧标题')
  assert.equal(name({taskId:7}),'计网')
  assert.equal(name({subjectId:1}),'计网')
  assert.equal(name({taskId:99,title:'归档记录'}),'归档记录')
})
test('sync start retries on a reminder update and keeps all unrelated fields',async()=>{
  let tries=0,read=0
  const value='2026-12-02'
  const result=await syncStart({value,base:null},{
    current:()=>true,
    read:async()=>({revision:++read,start:null,reminders:[{title:'r'+read}],countdowns:[{id:1}]}),
    write:async doc=>{
      if(++tries===1)throw {status:409}
      assert.deepEqual(doc,{revision:2,start:value,reminders:[{title:'r2'}],countdowns:[{id:1}]})
    }
  })
  assert.deepEqual(result,{value,base:value})
  assert.equal(tries,2)
})
test('start merge handles reset, conflict, stale sessions and lost responses',async()=>{
  const local='2026-12-01', remote='2026-12-03'
  let writes=0
  const api={current:()=>true,read:async()=>({start:remote}),write:async()=>{writes++},choose:async(a,b)=>b}
  for(const state of [{value:local,base:local},{value:remote,base:null},{value:local,base:null}]){
    assert.deepEqual(await syncStart(state,api),{value:remote,base:remote})
  }
  let active=true
  assert.equal(await syncStart({value:local,base:null},{...api,current:()=>active,read:async()=>{active=false;return {start:null}}}),undefined)
  assert.equal(writes,0)
  assert.deepEqual(await syncStart({value:null,base:remote},api),{value:null,base:null})
  assert.equal(writes,1)
})
test('two different tasks share their archived item color and details',()=>{
  const data=[{...row(1,45),taskId:1,title:'跑步',collectionId:2},{...row(2,30),taskId:2,title:'瑜伽',collectionId:3}]
  const {rows}=study.summarize(data,now)
  const groups=report(rows,[{id:1,name:'运动',archived:true,color:'#94DFCC'}],today,today).groups
  assert.deepEqual(groups.map(g=>[g.name,g.minutes,g.count,g.color]),[['运动',75,2,'#94DFCC']])
  assert.deepEqual(groups[0].records.map(r=>r.title).sort(),['瑜伽','跑步'])
})
