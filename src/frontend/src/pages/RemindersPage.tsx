import { SyncStatus } from "../components/OrganizerSync";
import { withReminderWrite } from "../lib/reminderWrite";
import type { Prefill } from "../lib/companion/parse";
import ReminderTimePicker from "../components/ReminderTimePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Bell, BellRing, Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useGetTasks, useGetCollections } from "../hooks/useQueries";
import { useAuth } from "../hooks/useAuth";
import { daysLeft, loadCountdowns } from "../lib/countdowns";
import { toast } from "sonner";
import { useCompactDialogViewport } from "../hooks/useCompactDialogViewport";
import { DAYS, dateKeyLocal, loadReminders, loadReminderSettings, nextOccurrence, REMINDER_CHANGE, remindersStorageKey, repeatLabel, saveReminders, saveReminderSettings, type Day, type Reminder, type ReminderLink, type ReminderDraftRequest, FOCUS_MODES, validReminderLink, reminderKind, reminderAction, reminderCountdown, nextReminder, acknowledgeReminder, isReminderTime } from "../lib/reminders";
import { notificationPermission, playReminderSound, requestReminderPermission, showReminderNotification } from "../lib/reminderNotifications";
import "./reminders.css";

type Mode="once"|"daily"|"weekdays"|"custom";
const WORKDAYS= DAYS.slice(0,5);
const defaultDraft=()=>{
  const next=new Date(Date.now()+30*60000);
  return {title:"",time:`${String(next.getHours()).padStart(2,"0")}:${String(next.getMinutes()).padStart(2,"0")}`,date:dateKeyLocal(next),days:[...WORKDAYS] as Day[],mode:"once" as Mode,message:"",link:undefined as ReminderLink|undefined};
};
const modes=[["once","仅一次"],["daily","每天"],["weekdays","工作日"],["custom","自定义"]] as const;
function displayDate(at:number){return new Date(at).toLocaleDateString("zh-CN",{month:"long",day:"numeric",weekday:"short"});}
function displayTime(at:number){return new Date(at).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit",hour12:false});}
export default function RemindersPage({prefill,initialDraft,onOpenTarget}:{prefill:Extract<Prefill,{kind:"reminder"}>|null;initialDraft:ReminderDraftRequest|null;onOpenTarget:(r:Reminder)=>Promise<boolean>}) {
  const {username}=useAuth();
  const tasks=useGetTasks("todo");
  const collections=useGetCollections();
  const exams=loadCountdowns().filter(e=>daysLeft(e.date)>=0);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const busy=useRef(false);
  const [rows,setRows]=useState(loadReminders);
  const [now,setNow]=useState(Date.now);
  const [settings,setSettings]=useState(loadReminderSettings);
  const [permission,setPermission]=useState(notificationPermission);
  const [open,setOpen]=useState(false);
  const [editing,setEditing]=useState<string|null>(null);
  const [draft,setDraft]=useState(defaultDraft);
  const [remove,setRemove]=useState<Reminder|null>(null);
  const viewport=useCompactDialogViewport(open);
  useEffect(()=>{
    const refresh=()=>{setRows(loadReminders());setNow(Date.now());setPermission(notificationPermission());};
    const key=remindersStorageKey();
    const sync=(e:StorageEvent)=>{if(e.key===key)refresh();};
    window.addEventListener(REMINDER_CHANGE,refresh);window.addEventListener("storage",sync);window.addEventListener("focus",refresh);
    const timer=window.setInterval(refresh,15000);
    return ()=>{clearInterval(timer);window.removeEventListener(REMINDER_CHANGE,refresh);window.removeEventListener("storage",sync);window.removeEventListener("focus",refresh);};
  },[]);
  const persist=async(update:(r:Reminder[])=>Reminder[])=>{
    try{await withReminderWrite(()=>saveReminders(update(loadReminders())));return true;}catch{toast.error("无法保存提醒，请检查浏览器存储权限。");return false;}
  };
  const start=(r?:Reminder)=>{
    setEditing(r?.id??null);
    setDraft(r?{title:r.title,time:r.time,date:r.date??dateKeyLocal(new Date()),days:r.days,mode:r.date?"once":DAYS.every(d=>r.days.includes(d))?"daily":r.days.length===5&&WORKDAYS.every(d=>r.days.includes(d))?"weekdays":"custom",message:r.message,link:r.link}:defaultDraft());
    setOpen(true);
  };
  useEffect(()=>{
    if(prefill){
      const {title,time,date,weekday}=prefill;
      const base=defaultDraft();
      setEditing(null);
      setDraft({...base,title,time,date:date ?? base.date,mode:weekday===undefined?"once":"custom",
        days:weekday===undefined?base.days:[DAYS[weekday]]});
      setOpen(true);
    } else if(initialDraft){setEditing(null);setDraft({...defaultDraft(),title:initialDraft.title,link:initialDraft.link,mode:"once"});setOpen(true);}
  },[initialDraft,prefill]);
  const targetText=(r:Reminder)=>{
    const link=r.link;
    if(!link)return "自由安排";
    if(!validReminderLink(link))return "关联异常，请编辑";
    if(link.kind==="focus")return FOCUS_MODES[link.mode]+" · "+(link.minutes===null?"不限时":link.minutes+" 分钟");
    if(link.kind==="exam"){const e=exams.find(x=>x.id===link.examId);return e?[r.title===e.name?null:e.name,e.date,daysLeft(e.date)+" 天"].filter(Boolean).join(" · "):"倒数日已删除或结束";}
    if(link.owner!==username)return "关联任务不属于当前账号";
    if(tasks.isError)return "暂时无法读取任务";
    if(!tasks.data)return "正在读取任务";
    const t=tasks.data.find(x=>x.id===link.taskId);
    return t?[r.title===t.title?null:t.title,t.plannedMinutes+" 分钟",t.collectionId==null?"未分组":collections.data?.find(c=>c.id===t.collectionId)?.name].filter(Boolean).join(" · "):"任务已完成或删除";
  };
  const targetAvailable=(r:Reminder)=>{
    const l=r.link;
    if(!validReminderLink(l))return false;
    return l.kind==="focus" || (l.kind==="exam"?exams.some(e=>e.id===l.examId):l.owner===username && !tasks.isError && !!tasks.data?.some(t=>t.id===l.taskId));
  };
  const chooseKind=(kind:string)=>setDraft(d=>({...d,link:kind==="focus"?{kind:"focus",mode:"free",minutes:25,description:""}:kind==="task"?{kind:"task",taskId:-1,owner:username??""}:kind==="exam"?{kind:"exam",examId:""}:undefined}));
  async function openTarget(r:Reminder){
    if(busy.current)return;
    busy.current=true;
    try{
      const ok=await onOpenTarget(r);
      if(ok && r.pendingAt!=null)persist(old=>old.map(x=>x.id===r.id&&x.pendingAt===r.pendingAt?acknowledgeReminder(x,Date.now()):x));
    }finally{busy.current=false;}
  }
  async function submit(e:React.FormEvent){
    e.preventDefault();
    if(!draft.title.trim()){toast.error("请输入提醒标题");return;}
    if(draft.link && (!validReminderLink(draft.link) || !targetAvailable({id:"",title:draft.title,time:draft.time,days:[],message:"",enabled:true,link:draft.link}))){toast.error("请选择有效的关联对象和专注设置，或改为自定义提醒");return;}
    const days=draft.mode==="daily"?[...DAYS]:draft.mode==="weekdays"?[...WORKDAYS]:draft.mode==="custom"?draft.days:[];
    const minute=Math.floor(Date.now()/60000)*60000;
    if(!isReminderTime(draft.time)){toast.error("请选择有效的提醒时间");return;}
    const scheduled=new Date(draft.date+"T"+draft.time+":00");
    if(draft.mode==="once"&&(!draft.date||!Number.isFinite(scheduled.getTime())||dateKeyLocal(scheduled)!==draft.date||scheduled.getTime()<minute)){toast.error("请选择当前或未来的日期和时间");return;}
    if(draft.mode!=="once"&&!days.length){toast.error("请至少选择一天");return;}
    const r:Reminder={id:editing??(typeof crypto.randomUUID==="function"?crypto.randomUUID():String(Date.now())),title:draft.title.trim(),time:draft.time,days,message:draft.message.trim(),enabled:true,createdAt:minute,date:draft.mode==="once"?draft.date:undefined,link:draft.link};
    if(await persist(old=>editing?old.map(x=>x.id===editing?{...r,enabled:x.completedAt!=null?true:x.enabled}:x):[...old,r])){setOpen(false);toast.success(editing?"提醒已更新":"提醒已设置");}
  }
  const next=nextReminder(rows,now);
  const sorted=[...rows].sort((a,b)=> (nextOccurrence(a,now)??Infinity)-(nextOccurrence(b,now)??Infinity)||a.time.localeCompare(b.time));
  const toggle=(r:Reminder,enabled:boolean)=>persist(old=>old.map(x=>x.id===r.id?{...x,enabled,pendingAt:undefined,snoozeAt:undefined,...(enabled?{createdAt:Math.floor(Date.now()/60000)*60000,completedAt:undefined}:{})}:x));
  const test=async()=>{
    const sent=showReminderNotification({title:"StudyFlow 提醒测试",message:"系统通知已触发。"},"studyflow-reminder-test");
    const sounded=settings.sound?await playReminderSound(true):false;
    toast("学习提醒测试",{description:`站内提示正常；${sent?"已请求系统通知":"系统通知未发出"}${settings.sound?(sounded?"；提示音已播放":"；提示音未播放"):""}。`,duration:8000});
  };
  return <div className="sf-page-container sf-reminders-page" data-ocid="reminders.page">
    <header className="sf-reminder-heading"><div><h1 className="page-title">学习提醒</h1><SyncStatus/></div><div className="sf-reminder-heading-actions"><button className="sf-reminder-quiet" type="button" onClick={()=>setSettingsOpen(true)}><Bell size={17}/>通知设置</button><button className="sf-reminder-primary" type="button" onClick={()=>start()}><Plus size={18}/>新建提醒</button></div></header>
    <section className="sf-reminder-next sf-reminder-hero">
      <div className="sf-reminder-next-main"><p><BellRing size={17}/>{next?.r.pendingAt!=null?"待确认提醒":next?.r.snoozeAt!=null?"稍后提醒":"下一次学习安排"}</p><h2>{next?.r.title??"给下一次学习留个时间"}</h2>{next?<><span>{reminderKind(next.r)} · {targetText(next.r)}</span><span>{displayDate(next.at)} · {next.r.date?"单次":repeatLabel(next.r)}</span></>:<span>关联待办、专注或倒数日，到了时间就能前往学习。</span>}</div>
      <div className="sf-reminder-hero-side">{next?<><span className="sf-reminder-relative">{next.r.pendingAt!=null?"等待确认":reminderCountdown(next.at,now)}</span><strong>{displayTime(next.at)}</strong>{next.r.link&&targetAvailable(next.r)?<button className="sf-reminder-primary" type="button" onClick={()=>void openTarget(next.r)}>{reminderAction(next.r)}</button>:<button className="sf-reminder-quiet" type="button" onClick={()=>start(next.r)}>查看安排</button>}</>:<button className="sf-reminder-primary" type="button" onClick={()=>start()}><Plus size={17}/>创建安排</button>}</div>
    </section>
    <section className="sf-reminder-panel">
      <div className="sf-reminder-panel-heading"><h2>我的提醒</h2><span>{rows.filter(r=>r.enabled).length} 项启用 · 共 {rows.length} 项</span></div>
      {!rows.length&&<div className="sf-reminder-empty sf-reminder-empty-compact"><p>创建安排后，可在这里查看、调整或暂停提醒。</p></div>}
      {sorted.map(r=>{
        const at=nextOccurrence(r,now),status=r.completedAt!=null?"已完成":r.pendingAt!=null?"待确认":r.snoozeAt!=null?"稍后提醒":!r.enabled?"已暂停":at==null?"已过期":"已启用";
        return <div className="sf-reminder-row" key={r.id} data-enabled={r.enabled}>
          <div className="sf-reminder-info"><strong>{r.title}</strong><span className="sf-reminder-status">{reminderKind(r)} · {status}{at!=null&&r.pendingAt==null&&!r.date?` · ${displayDate(at)}`:""}</span>{r.link&&<p>{targetText(r)}</p>}{r.message&&<p>{r.message}</p>}{r.link&&targetAvailable(r)&&<button type="button" className="sf-reminder-text-action" onClick={()=>void openTarget(r)}>{reminderAction(r)} ›</button>}</div>
          <div className="sf-reminder-time"><strong>{r.time}</strong><span>{repeatLabel(r)}</span></div>
          <div className="sf-reminder-actions"><Switch aria-label={`启用提醒：${r.title}`} checked={r.enabled} disabled={r.completedAt!=null} onCheckedChange={v=>toggle(r,v)}/><DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label={`管理提醒：${r.title}`}><Ellipsis size={20}/></button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={()=>start(r)}><Pencil size={16}/>编辑</DropdownMenuItem><DropdownMenuItem className="text-destructive" onSelect={()=>setRemove(r)}><Trash2 size={16}/>删除</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
        </div>;
      })}
    </section>
    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}><DialogContent className="sf-reminder-settings-dialog sf-a1-card"><DialogHeader><DialogTitle>通知设置</DialogTitle><DialogDescription>管理当前设备上的提醒能力</DialogDescription></DialogHeader><section className="sf-reminder-settings">
      <div className="sf-reminder-setting"><div><strong>系统通知</strong><p>{permission==="granted"?"已授权（浏览器支持时生效）":permission==="denied"?"已拒绝，请在浏览器站点权限中开启":permission==="unsupported"?"此浏览器不支持当前网页通知方式":"尚未授权"}</p></div><button type="button" disabled={permission!=="default"} onClick={async()=>setPermission(await requestReminderPermission())}>{permission==="default"?"开启通知":permission==="granted"?"已授权":permission==="denied"?"已拒绝":"不可用"}</button></div>
      <div className="sf-reminder-setting"><div><strong>提醒音</strong><p>浏览器允许播放时响起；刷新后可能需要再次测试。</p></div><Switch aria-label="提醒音" checked={settings.sound} onCheckedChange={async v=>{try{saveReminderSettings({sound:v});setSettings({sound:v});if(v&&!(await playReminderSound(true)))toast.warning("当前浏览器未允许播放提示音");}catch{toast.error("设置保存失败");}}}/></div>
      <button className="sf-reminder-test" type="button" onClick={test}><BellRing size={17}/>发送测试提醒</button>
      <p className="sf-reminder-note">提醒按设备本地时间触发，通知权限和提示音由各设备单独设置。网页关闭、系统休眠或浏览器冻结时不能保证准时通知；重新进入后可补发最近24小时内符合条件的新提醒（旧计划首次最多补发5分钟内）。真正离线推送与跨设备同步待后端接入。</p>
    </section></DialogContent></Dialog>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sf-compact-dialog sf-reminder-editor" style={viewport} onOpenAutoFocus={e=>{if(window.matchMedia("(max-width:767px)").matches)e.preventDefault();}}><DialogHeader><DialogTitle>{editing?"编辑提醒":"新建提醒"}</DialogTitle><DialogDescription>选择学习安排，再设定提醒时间和重复方式。</DialogDescription></DialogHeader>
      <form className="sf-profile-form" onSubmit={submit}><div className="sf-profile-fields">
        <div className="sf-reminder-field"><Label>关联学习安排</Label><div className="sf-reminder-choice sf-reminder-kind-choice">{[["task","学习任务"],["focus","预约专注"],["exam","倒数日"],["custom","自定义"]].map(([id,label])=><button key={id} type="button" aria-pressed={(draft.link?.kind??"custom")===id} onClick={()=>chooseKind(id)}>{label}</button>)}</div></div>
        {draft.link?.kind==="task"&&<div className="sf-reminder-field"><Label htmlFor="reminder-task">选择待办任务</Label><select id="reminder-task" value={draft.link.taskId} onChange={e=>{const t=tasks.data?.find(x=>x.id===Number(e.target.value));if(t&&username)setDraft(d=>({...d,title:t.title,link:{kind:"task",taskId:t.id,owner:username}}));}}><option value={-1}>选择任务</option>{(tasks.data??[]).map(t=><option key={t.id} value={t.id}>{t.title}（{t.timerMode==="up"?"正向计时":t.plannedMinutes+" 分钟"}）</option>)}</select>{tasks.isError?<p>任务读取失败，请重试或改为自定义。</p>:tasks.isLoading?<p>正在读取任务…</p>:!tasks.data?.length?<p>暂无待办，请先到专注页添加。</p>:null}{draft.link.owner!==username&&<p>原关联账号不同，请重新选择。</p>}</div>}
        {draft.link?.kind==="exam"&&<div className="sf-reminder-field"><Label htmlFor="reminder-exam">选择倒数日</Label><select id="reminder-exam" value={draft.link.examId} onChange={e=>{const exam=exams.find(x=>x.id===e.target.value);if(exam)setDraft(d=>({...d,title:exam.name,link:{kind:"exam",examId:exam.id}}));}}><option value="">选择倒数日</option>{exams.map(e=><option key={e.id} value={e.id}>{e.name}（{e.date}）</option>)}</select>{!exams.length&&<p>暂无可选倒数日，请在开始专注中添加倒数日。</p>}</div>}
        {draft.link?.kind==="focus"&&<div className="sf-reminder-field"><Label htmlFor="reminder-focus-mode">专注模式</Label><select id="reminder-focus-mode" value={draft.link.mode} onChange={e=>setDraft(d=>d.link?.kind==="focus"?{...d,link:{...d.link,mode:e.target.value as keyof typeof FOCUS_MODES}}:d)}>{Object.entries(FOCUS_MODES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><Label htmlFor="reminder-focus-duration">时长（不限时或 1–180 分钟）</Label><Input id="reminder-focus-duration" type="number" min={1} max={180} step={1} value={draft.link.minutes??""} placeholder="留空为不限时" onChange={e=>setDraft(d=>d.link?.kind==="focus"?{...d,link:{...d.link,minutes:e.target.value===""?null:Number(e.target.value)}}:d)}/><Label htmlFor="reminder-focus-description">专注内容</Label><Input id="reminder-focus-description" value={draft.link.description} onChange={e=>setDraft(d=>d.link?.kind==="focus"?{...d,link:{...d.link,description:e.target.value}}:d)} maxLength={300}/></div>}
        <div className="sf-reminder-field"><Label htmlFor="reminder-title">标题</Label><Input id="reminder-title" value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))} placeholder="例如：英语听力训练" maxLength={100}/></div>
        <div className="sf-reminder-field"><Label>时间</Label><ReminderTimePicker value={draft.time} onConfirm={time=>setDraft(d=>({...d,time}))}/></div>
        <div className="sf-reminder-field"><Label>重复方式</Label><div className="sf-reminder-choice">{modes.map(([id,label])=><button key={id} type="button" aria-pressed={draft.mode===id} onClick={()=>setDraft(d=>({...d,mode:id}))}>{label}</button>)}</div></div>
        {draft.mode==="once"&&<div className="sf-reminder-field"><Label htmlFor="reminder-date">日期</Label><Input id="reminder-date" type="date" min={dateKeyLocal(new Date())} value={draft.date} onChange={e=>setDraft(d=>({...d,date:e.target.value}))}/></div>}
        {draft.mode==="custom"&&<div className="sf-reminder-field"><Label>星期</Label><div className="sf-reminder-choice">{DAYS.map(day=><button key={day} type="button" aria-pressed={draft.days.includes(day)} onClick={()=>setDraft(d=>({...d,days:d.days.includes(day)?d.days.filter(x=>x!==day):[...d.days,day]}))}>{day}</button>)}</div></div>}
        <div className="sf-reminder-field"><Label htmlFor="reminder-message">留言（选填）</Label><Textarea id="reminder-message" rows={2} value={draft.message} onChange={e=>setDraft(d=>({...d,message:e.target.value}))} placeholder="给自己留句话" maxLength={300}/></div>
      </div><Button type="submit" className="sf-reminder-primary">{editing?"保存修改":"创建提醒"}</Button></form>
    </DialogContent></Dialog>
    <AlertDialog open={!!remove} onOpenChange={v=>{if(!v)setRemove(null);}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>删除提醒？</AlertDialogTitle><AlertDialogDescription>删除后不再收到「{remove?.title}」的提醒。</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>取消</AlertDialogCancel><AlertDialogAction onClick={()=>{if(remove)persist(old=>old.filter(x=>x.id!==remove.id));setRemove(null);}}>删除</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}
