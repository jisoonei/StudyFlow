import ReminderTimePicker from "../components/ReminderTimePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Bell, BellRing, CalendarDays, Clock3, Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useCompactDialogViewport } from "../hooks/useCompactDialogViewport";
import { DAYS, dateKeyLocal, getCurrentTime, loadReminders, loadReminderSettings, nextOccurrence, REMINDER_CHANGE, REMINDERS_STORAGE_KEY, repeatLabel, saveReminders, saveReminderSettings, type Day, type Reminder } from "../lib/reminders";
import { notificationPermission, playReminderSound, requestReminderPermission, showReminderNotification } from "../lib/reminderNotifications";
import "./reminders.css";

type Mode="once"|"daily"|"weekdays"|"custom";
const WORKDAYS= DAYS.slice(0,5);
const defaultDraft=()=>({title:"",time:getCurrentTime(),date:dateKeyLocal(new Date()),days:[...WORKDAYS] as Day[],mode:"weekdays" as Mode,message:""});
const modes=[["once","仅一次"],["daily","每天"],["weekdays","工作日"],["custom","自定义"]] as const;
function displayDate(at:number){return new Date(at).toLocaleDateString("zh-CN",{month:"long",day:"numeric",weekday:"short"});}
function displayTime(at:number){return new Date(at).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit",hour12:false});}
export default function RemindersPage() {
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
    const sync=(e:StorageEvent)=>{if(e.key===REMINDERS_STORAGE_KEY)refresh();};
    window.addEventListener(REMINDER_CHANGE,refresh);window.addEventListener("storage",sync);window.addEventListener("focus",refresh);
    const timer=window.setInterval(refresh,15000);
    return ()=>{clearInterval(timer);window.removeEventListener(REMINDER_CHANGE,refresh);window.removeEventListener("storage",sync);window.removeEventListener("focus",refresh);};
  },[]);
  const persist=(update:(r:Reminder[])=>Reminder[])=>{
    try{saveReminders(update(loadReminders()));return true;}catch{toast.error("无法保存提醒，请检查浏览器存储权限。");return false;}
  };
  const start=(r?:Reminder)=>{
    setEditing(r?.id??null);
    setDraft(r?{title:r.title,time:r.time,date:r.date??dateKeyLocal(new Date()),days:r.days,mode:r.date?"once":DAYS.every(d=>r.days.includes(d))?"daily":r.days.length===5&&WORKDAYS.every(d=>r.days.includes(d))?"weekdays":"custom",message:r.message}:defaultDraft());
    setOpen(true);
  };
  function submit(e:React.FormEvent){
    e.preventDefault();
    if(!draft.title.trim()){toast.error("请输入提醒标题");return;}
    const days=draft.mode==="daily"?[...DAYS]:draft.mode==="weekdays"?[...WORKDAYS]:draft.mode==="custom"?draft.days:[];
    const minute=Math.floor(Date.now()/60000)*60000;
    if(draft.mode==="once"&&(!draft.date||new Date(draft.date+"T"+draft.time+":00").getTime()<minute)){toast.error("请选择当前或未来的日期和时间");return;}
    if(draft.mode!=="once"&&!days.length){toast.error("请至少选择一天");return;}
    const r:Reminder={id:editing??(typeof crypto.randomUUID==="function"?crypto.randomUUID():String(Date.now())),title:draft.title.trim(),time:draft.time,days,message:draft.message.trim(),enabled:true,createdAt:minute,date:draft.mode==="once"?draft.date:undefined};
    if(persist(old=>editing?old.map(x=>x.id===editing?{...r,enabled:x.completedAt!=null?true:x.enabled}:x):[...old,r])){setOpen(false);toast.success(editing?"提醒已更新":"提醒已设置");}
  }
  const upcoming=rows.map(r=>({r,at:nextOccurrence(r,now)})).filter((x):x is {r:Reminder;at:number}=>x.at!=null).sort((a,b)=>a.at-b.at);
  const next=upcoming[0];
  const sorted=[...rows].sort((a,b)=> (nextOccurrence(a,now)??Infinity)-(nextOccurrence(b,now)??Infinity)||a.time.localeCompare(b.time));
  const toggle=(r:Reminder,enabled:boolean)=>persist(old=>old.map(x=>x.id===r.id?{...x,enabled,pendingAt:undefined,snoozeAt:undefined,...(enabled?{createdAt:Math.floor(Date.now()/60000)*60000,completedAt:undefined}:{})}:x));
  const test=async()=>{
    const sent=showReminderNotification({title:"StudyFlow 提醒测试",message:"系统通知已触发。"},"studyflow-reminder-test");
    const sounded=settings.sound?await playReminderSound(true):false;
    toast("学习提醒测试",{description:`站内提示正常；${sent?"已请求系统通知":"系统通知未发出"}${settings.sound?(sounded?"；提示音已播放":"；提示音未播放"):""}。`,duration:8000});
  };
  return <div className="sf-page-container sf-reminders-page" data-ocid="reminders.page">
    <header className="sf-reminder-heading"><div><h1 className="page-title">学习提醒</h1><p>安排学习节奏，不错过重要计划。</p></div><button className="sf-reminder-primary" type="button" onClick={()=>start()}><Plus size={18}/>新建提醒</button></header>
    <section className="sf-reminder-next">
      <div className="sf-reminder-next-icon"><BellRing size={27}/></div>
      <div className="sf-reminder-next-main"><p>{next?.r.pendingAt!=null?"待确认提醒":next?.r.snoozeAt!=null?"稍后提醒":"下一次提醒"}</p><strong>{next?displayTime(next.at):"暂无安排"}</strong><h2>{next?.r.title??"设置一个学习提醒吧"}</h2>{next&&<span>{displayDate(next.at)} · {repeatLabel(next.r)}</span>}</div>
      <div className="sf-reminder-count"><strong>{rows.filter(r=>r.enabled).length}</strong><span>项已启用</span></div>
    </section>
    <section className="sf-reminder-panel">
      <div className="sf-reminder-panel-heading"><h2>我的提醒</h2><span>{rows.length} 项</span></div>
      {!rows.length&&<div className="sf-reminder-empty"><CalendarDays size={32}/><strong>还没有学习提醒</strong><p>添加一次性或重复提醒，按自己的节奏学习。</p><button type="button" onClick={()=>start()}>创建第一个提醒</button></div>}
      {sorted.map(r=>{
        const at=nextOccurrence(r,now),status=r.completedAt!=null?"已完成":r.pendingAt!=null?"待确认":r.snoozeAt!=null?"稍后提醒":!r.enabled?"已暂停":at==null?"已过期":"已启用";
        return <div className="sf-reminder-row" key={r.id} data-enabled={r.enabled}>
          <div className="sf-reminder-time"><strong>{r.time}</strong><span>{repeatLabel(r)}</span></div>
          <div className="sf-reminder-info"><strong>{r.title}</strong><span className="sf-reminder-status">{status}{at!=null&&r.pendingAt==null?` · ${displayDate(at)}`:""}</span>{r.message&&<p>{r.message}</p>}</div>
          <div className="sf-reminder-actions"><Switch aria-label={`启用提醒：${r.title}`} checked={r.enabled} disabled={r.completedAt!=null} onCheckedChange={v=>toggle(r,v)}/><DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label={`管理提醒：${r.title}`}><Ellipsis size={20}/></button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={()=>start(r)}><Pencil size={16}/>编辑</DropdownMenuItem><DropdownMenuItem className="text-destructive" onSelect={()=>setRemove(r)}><Trash2 size={16}/>删除</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
        </div>;
      })}
    </section>
    <section className="sf-reminder-panel sf-reminder-settings">
      <div className="sf-reminder-panel-heading"><h2>通知设置</h2><Bell size={19}/></div>
      <div className="sf-reminder-setting"><div><strong>系统通知</strong><p>{permission==="granted"?"已授权（浏览器支持时生效）":permission==="denied"?"已拒绝，请在浏览器站点权限中开启":permission==="unsupported"?"此浏览器不支持当前网页通知方式":"尚未授权"}</p></div><button type="button" disabled={permission!=="default"} onClick={async()=>setPermission(await requestReminderPermission())}>{permission==="default"?"开启通知":permission==="granted"?"已授权":permission==="denied"?"已拒绝":"不可用"}</button></div>
      <div className="sf-reminder-setting"><div><strong>提醒音</strong><p>浏览器允许播放时响起；刷新后可能需要再次测试。</p></div><Switch aria-label="提醒音" checked={settings.sound} onCheckedChange={async v=>{try{saveReminderSettings({sound:v});setSettings({sound:v});if(v&&!(await playReminderSound(true)))toast.warning("当前浏览器未允许播放提示音");}catch{toast.error("设置保存失败");}}}/></div>
      <button className="sf-reminder-test" type="button" onClick={test}><BellRing size={17}/>发送测试提醒</button>
      <p className="sf-reminder-note">当前为本机网页提醒，使用设备本地时间。网页关闭、系统休眠或浏览器冻结时不能保证准时通知；重新进入后可补发最近24小时内符合条件的新提醒（旧计划首次最多补发5分钟内）。真正离线推送与跨设备同步待后端接入。</p>
    </section>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sf-compact-dialog sf-reminder-editor" style={viewport} onOpenAutoFocus={e=>{if(window.matchMedia("(max-width:767px)").matches)e.preventDefault();}}><DialogHeader><DialogTitle>{editing?"编辑提醒":"新建提醒"}</DialogTitle><DialogDescription>设置时间和重复方式</DialogDescription></DialogHeader>
      <form className="sf-profile-form" onSubmit={submit}><div className="sf-profile-fields">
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
