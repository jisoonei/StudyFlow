// Run with Node 24 and a bundled conversation.js plus studyGuide.js directory.
const assert=require("node:assert/strict")
const {interpret,report}=require(process.argv[2]+"/conversation.js")
const {guide}=require(process.argv[2]+"/studyGuide.js")
const now=Date.parse("2024-01-01T00:00:00+08:00")
const ask=(q,s,owner="A",at=now)=>interpret(q,owner,at,s)
const suggest=(q,s)=>ask(q,s)?.answer??guide(q,"A",now,s)
for(const [q,n] of [
 ["十五分钟可以做哪些待办",15],["我还剩二十分钟，先做什么",20],
 ["手头有半个小时，做点啥合适",30],["只剩一刻钟，推荐一项待办",15],
 ["就１０分钟，能干点什么",10],["还有10分钟，选一个能做完的任务",10]
])assert.deepEqual(ask(q),{kind:"budget",minutes:n},q)
for(const [q,w] of [
 ["帮我看一下今天总共学了几分钟",["今天"]],["今儿一共专注多久了呀",["今天"]],
 ["我上周和这周各学了多长时间",["上周","本周"]],["上个星期跟这个星期分别学了多久",["上周","本周"]],
 ["近七天学习时长",["近七天"]],["那昨天呢",["昨天"]],["今天和昨天各学了多久",["今天","昨天"]]
])assert.deepEqual(ask(q),{kind:"time",windows:w},q)
const rows=[[now-1,40],[now,20],[now+1,70],[now,100,now],[now,-1],[now,0]].map(([timestamp,duration,deletedAt])=>({timestamp,duration,deletedAt}))
assert.match(report(rows,["今天","本周","上周","近七天"],now),/今天学了 20.*本周学了 20.*上周学了 40.*近七天学了 60/)
assert.match(report([],["今天"],now),/没有已保存/)
for(const q of ["下一条提醒是什么时候","下一次什么时候会提醒我","我还有哪些提醒","我下个闹钟是几点","提醒还有多久响"])assert.equal(ask(q)?.kind,"agenda",q)
for(const q of ["明早八点提醒我背单词","别提醒我","取消","开始听数学课","开始数学","不要学英语","给我添加一个英语任务30分钟","提醒内容写‘开始’","如果我说学英语","不要给我看待办","别帮我查今天学了多久","开始第一个吧","删除英语待办"])assert.equal(ask(q),undefined,q)
for(const q of ["这篇阅读的第三题为什么选B","这题为啥选A","第5题怎么解"])assert.match(ask(q).answer.text,/题干/,q)
const a=suggest("数学和英语各半小时")
assert.match(a.text,/数学 30.*英语 30.*60/)
assert.equal(a.state.minutes,undefined)
const b=suggest("第二个",a.state)
assert.equal(b.state.minutes,30)
assert.match(b.state.title,/英语/)
assert.match(suggest("我想练听力",b.state).state.title,/听力/)
assert.equal(suggest("数学和英语一共半小时").state,undefined)
assert.match(suggest("数学20分钟，然后英语10分钟").text,/数学 20.*英语 10/)
const c=suggest("给我整点英语，半小时")
const d=suggest("我想练听力",c.state)
const e=suggest("压到十五分钟行吗",d.state)
assert.equal(e.state.minutes,15)
assert.match(e.state.title,/听力/)
const alt=suggest("换一种方法",e.state)
assert.notEqual(alt.text,e.text)
assert.notEqual(suggest("再换一种",alt.state).text,alt.text)
assert.match(suggest("别练听力了，换成口语",e.state).state.title,/口语/)
assert.equal(ask("换一种方法",e.state,"B"),undefined)
assert.equal(ask("换一种方法",e.state,"A",now+900000),undefined)
assert.equal(ask("换一种方法",{...e.state,turns:6}),undefined)
assert.match(suggest("老是记不住怎么办",suggest("背单词").state).text,/例句/)
assert.match(suggest("看得懂但不会做",suggest("学高数").state).text,/条件/)
console.log('PASS paraphrases, grouped periods, budget, no-action guards, multi-goal, follow-ups and expiry')

// Reject uncertain assignments instead of silently dropping a duration.
const paired=suggest("英语和高数分别安排十分钟和二十分钟")
assert.match(paired.text,/英语 10.*高数 20.*30/)
const second=suggest("第二个",paired.state)
const shortened=suggest("只学一刻钟",second.state)
assert.equal(shortened.state.minutes,15)
assert.match(shortened.state.title,/高数/)
for(const q of ["数学和英语分别十分钟到二十分钟","英语10分钟和数学20分钟再加5分钟","英语和数学分别十分钟或二十分钟或者三十分钟"]){
 assert.ok(!ask(q)?.answer?.state?.choices,q)
}
assert.equal(ask("待会儿最先响的是哪个提醒").kind,"agenda")
assert.equal(ask("明天八点提醒我看看哪个作业没交"),undefined)
assert.equal(ask("上课前还有半个钟头先干点啥").minutes,30)
assert.match(ask("第三题选A的依据是什么").answer.text,/题干/)
assert.equal(suggest("高数我打算学半个钟头，怎么分配").state.minutes,30)
for (const q of ["英语听力留给我二十分钟，怎么练","想花一刻钟背单词，帮我规划下"])
 assert.doesNotMatch(suggest(q).state.title,/留给我|帮我/)
