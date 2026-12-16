// Pass bundled studyGuide.js and optionally the V2.1 fixture file.
const assert = require('node:assert/strict')
const {guide,readRequest,validStudy}=require(process.argv[2])
const ask=(q,ctx)=>guide(q,'A',1000,ctx)
for(const q of ['学英语','我要学英语','我想学英语','想要学英语','英语怎么学','我想复习一下英语']){
 const a=ask(q)
 assert.match(a.text,/短文/,q)
 assert.equal(a.state.minutes,undefined)
 assert.equal(ask('30分钟',a.state).state.minutes,30)
}
for(const [q,n,method] of [
 ['我要学英语30分钟',30,'复述'],['我只有半小时学英语',30,'短文'],
 ['我想练听力一刻钟',15,'听写'],['我想用二十分钟复习高数',20,'重做'],
 ['练口语１５分钟',15,'录一段'],['我准备学SQL一个半小时',90,'输出'],
 ['我想学计算机网络40分钟',40,'流程'],['学英语写作半个小时',30,'观点'],
 ['我要背单词10分钟',10,'短句'],['今天想预习有机化学20分钟',20,'例子']
]){
 const a=ask(q)
 assert.equal(a?.state?.minutes,n,q)
 assert.ok(a.text.includes(method),q)
 assert.equal([...a.text.matchAll(/(\d+) 分钟/g)].slice(1).reduce((s,m)=>s+ +m[1],0),n)
}
const a=ask('我要学英语30分钟').state
const b=ask('练听力',a).state
assert.equal(b.minutes,30)
assert.match(b.title,/听力/)
assert.equal(ask('改成15分钟',b).state.minutes,15)
assert.equal(ask('取消',a).state,undefined)
assert.equal(validStudy(a,'B',1001),undefined)
assert.equal(validStudy(a,'A',901000),undefined)
assert.equal(validStudy({...a,turns:6},'A',1001),undefined)
assert.equal(validStudy(a,'A',0),undefined)
assert.equal(ask('改成15分钟'),undefined)
for (const q of ['不要学英语','别给我学英语','如果我说学英语','学英语0分钟','学英语200分钟','学英语三十分钟再学数学二十分钟','删除英语待办','学英语30分钟然后开始','给我新建学英语任务30分钟','学习了多久','学英语还是学数学','学英语3 0分钟','帮我写完作业','学英语30分钟并提醒我','学英语20到30分钟']) assert.equal(ask(q)?.state,undefined,q)
for(const [q,target] of [['有哪些作业','有哪些待办'],['我今天学了多长时间','今日复盘'],['最近一周怎么样','近七天复盘'],['我只有半小时','我有30分钟帮我安排一项'],['不要给我看待办','不要给我看待办']])assert.equal(readRequest(q),target)
assert.match(ask('单词总是记不住').text,/例句/)
assert.match(ask('英语听力听不懂').text,/音频/)
if(process.argv[3])for(const l of require('node:fs').readFileSync(process.argv[3],'utf8').trim().split('\n')){
 const {input}=JSON.parse(l)
 assert.equal(ask(input),undefined,input)
 assert.equal(readRequest(input),input)
}
console.log('PASS study guide, generalization, prior routes and reset')
