const test=require('node:test')
const assert=require('node:assert/strict')
const load=require('./load-typescript.cjs')
const study=load('../src/lib/study.ts')
const {bounds,report,iso,parseDay,change,duration}=load('../src/lib/prep.ts',{'./study':study})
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
  assert.deepEqual([r.total,r.hours[0],r.hours[8],r.groups.length],[79,61,18,2])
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
