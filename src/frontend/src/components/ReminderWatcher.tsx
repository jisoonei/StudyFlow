import {subscribed} from "./BackgroundPush";
import { withReminderWrite } from "../lib/reminderWrite";
import { useEffect, useRef, useState } from "react";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { acknowledgeReminder, advanceReminders, loadReminders, loadReminderSettings, remindersStorageKey, REMINDER_CHANGE, saveReminders, snoozeReminder, reminderAction, type Reminder } from "../lib/reminders";
import { playReminderSound, showReminderNotification } from "../lib/reminderNotifications";
import "../pages/reminders.css";
export default function ReminderWatcher({onOpenTarget}:{onOpenTarget:(r:Reminder)=>Promise<boolean>}) {
  const busy=useRef(false);
  const [pending,setPending]=useState<Reminder[]>([]);
  useEffect(()=>{
    let disposed=false;
    const refresh=()=>{
      if(disposed)return;
      const {rows,triggered}=advanceReminders(loadReminders(),Date.now());
      if(triggered.length) {
        try {saveReminders(rows);} catch { /* display pending in this tab even if storage fails */ }
        for(const r of triggered) {
          if(document.visibilityState!=="visible"&&!subscribed()) showReminderNotification(r,`studyflow-${r.id}-${r.pendingAt}`);
        }
        if(loadReminderSettings().sound) void playReminderSound();
      }
      setPending(rows.filter(r=>r.enabled && r.pendingAt!=null));
    };
    const check=()=>{
      const {rows,triggered}=advanceReminders(loadReminders(),Date.now());
      if(!triggered.length)return setPending(rows.filter(r=>r.enabled && r.pendingAt!=null));
      void withReminderWrite(refresh).catch(()=>{ /* retry on next tick */ });
    };
    const key = remindersStorageKey();
    const sync=(e:StorageEvent)=>{if(e.key===key)check();};
    check();
    const interval=window.setInterval(check,10000);
    window.addEventListener(REMINDER_CHANGE,check);
    window.addEventListener("focus",check);
    window.addEventListener("storage",sync);
    document.addEventListener("visibilitychange",check);
    return ()=>{disposed=true;clearInterval(interval);window.removeEventListener(REMINDER_CHANGE,check);window.removeEventListener("focus",check);window.removeEventListener("storage",sync);document.removeEventListener("visibilitychange",check);};
  },[]);
  async function handle(r:Reminder,snooze:boolean) {
    const now=Date.now();
    try { await withReminderWrite(()=>saveReminders(loadReminders().map(x=>x.id===r.id&&x.pendingAt===r.pendingAt?(snooze?snoozeReminder(x,now):acknowledgeReminder(x,now)):x))); }
    catch { toast.error("提醒状态保存失败，请检查浏览器存储权限。"); }
  }
  async function openTarget(r:Reminder) {
    if(busy.current)return;
    const current=loadReminders().find(x=>x.id===r.id&&x.enabled&&x.pendingAt===r.pendingAt);
    if(!current)return;
    busy.current=true;
    try{if(await onOpenTarget(current))handle(current,false);}finally{busy.current=false;}
  }
  if(!pending.length)return null;
  const r=pending[0];
  return <aside className="sf-reminder-alert" role="alert" aria-live="assertive">
    <div className="sf-reminder-alert-head"><BellRing size={20}/><strong>学习提醒</strong>{pending.length>1&&<span>还有 {pending.length-1} 项</span>}</div>
    <h2>{r.title}</h2><p>{r.message || "你安排的学习时间到了。"}</p>
    <div className="sf-reminder-alert-actions"><button type="button" onClick={()=>handle(r,true)}>5分钟后提醒</button><button type="button" onClick={()=>handle(r,false)}>知道了</button>{r.link&&<button type="button" onClick={()=>void openTarget(r)}>{reminderAction(r)}</button>}</div>
  </aside>;
}
