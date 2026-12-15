const assert = require('node:assert/strict')
const test = require('node:test')
const load = require('./load-typescript.cjs')
const study = load('../src/lib/study.ts')
const achievements = load('../src/lib/achievements.ts')
const { analyze } = load('../src/lib/analysis.ts', {'./study':study,'./achievements':achievements})
const monday = Date.parse('2026-12-14T00:00:00+08:00')
const now = monday + 19 * 3600000
const rows = [-1,0,6,12,18,20].map((h,id)=>({id,timestamp:monday+h*3600000,duration:15}))
rows[1].subjectId = 3
rows[2].subjectId = 4
rows[3].taskId = 8
const task = {id:8,status:'done',completedAt:now,actualMinutes:15}
const stats = study.summarize([...rows,{id:9,timestamp:now,duration:30,deletedAt:now}],now)
test('Shanghai Monday reset, saved minutes and period boundaries',()=>{
  const a = analyze(stats,[{id:3,name:'英语',color:'#A78BDC'}],[task,task],now)
  assert.equal(stats.seven,75)
  assert.equal(stats.week,60)
  assert.equal(a.groups.reduce((n,g)=>n+g.minutes,0),60)
  assert.deepEqual(a.groups.map(g=>g.key).sort(),['3','free','missing','task'])
  assert.deepEqual(a.periods.map(p=>p.count),[1,1,1,1])
  assert.equal(a.badges.length,18)
  assert.equal(a.badges.find(b=>b.id==='tasks-10').current,1)
  assert.equal(a.badges.find(b=>b.id==='minutes-1').achieved,true)
})
test('prior week, missing tasks, historical streak and duplicate study days',()=>{
  const s = study.summarize([1,2,2,3,5].map((d,id)=>({id,duration:10,timestamp:monday-d*86400000})),now)
  const a = analyze(s,[],null,now)
  assert.equal(a.count,0)
  assert.deepEqual(a.groups,[])
  assert.equal(a.partial,true)
  assert.equal(a.badges.some(b=>b.kind==='tasks'),false)
  assert.equal(a.badges.find(b=>b.id==='streak-7').current,3)
  assert.equal(a.badges.find(b=>b.id==='days-10').current,4)
  assert.equal(achievements.selectAchievementHighlights(a.badges).length,2)
})
