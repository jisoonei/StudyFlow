const assert=require('node:assert/strict');
const r=require(process.argv[2]);
const now=new Date(2026,11,9,10,0).getTime();
const base={id:'r',title:'复习',time:'11:00',days:[...r.DAYS],message:'',enabled:true};
const task={kind:'task',taskId:7,owner:'student'},focus={kind:'focus',mode:'recite',minutes:45,description:'单词'},exam={kind:'exam',examId:'exam-1'};
let count=0;
const check=(x,y)=>{assert.deepEqual(x,y);count++};
for (const link of [task,focus,exam,{...focus,minutes:null},{...focus,minutes:1},{...focus,minutes:180}])check(r.validReminderLink(link),true);
for (const link of [null,{},'focus',{kind:'task',taskId:'7',owner:'x'},{...task,owner:''},{...task,taskId:1.5},{...exam,examId:''},{...focus,mode:'toString'},{...focus,minutes:0},{...focus,minutes:181},{...focus,minutes:2.5},{...focus,description:null}])check(r.validReminderLink(link),false);
for (const [link,kind,action] of [[undefined,'自定义','知道了'],[task,'任务','前往任务'],[focus,'专注','准备专注'],[exam,'倒数日','查看倒数日'],[{},'关联异常','查看提醒']]){check(r.reminderKind({...base,link}),kind);check(r.reminderAction({...base,link}),action);}
check(r.nextReminder([],now),undefined);
check(r.nextReminder([{...base,enabled:false}],now),undefined);
check(r.nextReminder([{...base,id:'late',time:'12:00'},base],now).r.id,'r');
check(r.nextReminder([{...base,pendingAt:now-120000,id:'pending'},base],now).r.id,'pending');
check(r.nextReminder([{...base,pendingAt:now-120000,id:'pending',enabled:false},base],now).r.id,'r');
check(r.nextReminder([{...base,snoozeAt:now+300000,id:'snooze'},base],now).r.id,'snooze');
for(const [ms,label] of [[-1,'现在'],[0,'现在'],[1,'1 分钟后'],[60*60000,'1 小时后'],[75*60000,'1 小时 15 分钟后'],[1440*60000,'1 天后']])check(r.reminderCountdown(now+ms,now),label);
for(const link of [task,focus,exam]){const due={...base,time:'10:00',link};const a=r.advanceReminders([due],now).rows[0];check(a.link,link);check(r.snoozeReminder(a,now).link,link);check(r.acknowledgeReminder(a,now).link,link);}
console.log(`PASS ${count} link and next-reminder assertions`);

let timeChecks=0;
for(let h=0;h<24;h++)for(let m=0;m<60;m++){
  const t=String(h).padStart(2,"0")+":"+String(m).padStart(2,"0");
  assert.equal(r.isReminderTime(t),true);
  assert.equal(r.normalizeReminderTime(t),t);
  assert.equal(r.occurrenceOn({...base,time:t},new Date(now)),new Date(2026,11,9,h,m).getTime());
  timeChecks+=3;
}
for(const t of ["24:00","23:60","03:6","3:46","","03:046","-1:00","03:46:00","03:46\n"]){assert.equal(r.isReminderTime(t),false);timeChecks++;}
assert.equal(r.normalizeReminderTime("3:46"),"03:46");
assert.equal(r.normalizeReminderTime(" 03：46 "),"03:46");
assert.equal(r.normalizeReminderTime("24:00"),null);
console.log("PASS "+(timeChecks+3)+" time validation assertions");
