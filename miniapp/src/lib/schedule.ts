// Device-local dates match the web reminder clock. Compare civil dates, not elapsed hours.
import type { Reminder } from '../../../src/frontend/src/lib/reminders'
export type Entry = { id?:string; rule?:Reminder; title:string; when:string; taskId?:number; created?:number; paused?:boolean; pinned?:boolean }
const pad = (n:number) => String(n).padStart(2,'0')
export const date = (d:Date) => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
export const studyKey = (owner:string,dates:boolean) =>
  'sf_schedule:v1:'+encodeURIComponent(owner)+(dates?':dates':':alarms')
export const identity = (e:Entry) => e.id || JSON.stringify([e.when,e.title,e.taskId,e.created])
export function validEntry(e:Entry,dates:boolean) {
  if (!e || typeof e.title!=='string' || !e.title.trim() || typeof e.when!=='string') return false
  if (e.taskId!=null && (!Number.isSafeInteger(e.taskId)||e.taskId<=0)) return false
  if (!dates) return /^([01]\d|2[0-3]):[0-5]\d$/.test(e.when)
  return /^\d{4}-\d\d-\d\d$/.test(e.when) && Number.isFinite(Date.parse(e.when)) &&
    new Date(e.when).toISOString().slice(0,10)===e.when
}
export function remaining(e:Entry,now:Date) {
  const days=(Date.parse(e.when)-Date.parse(date(now)))/86400000
  return days===0?'就是今天':days>0?'还有 '+days+' 天':'已过 '+(-days)+' 天'
}
const days=['周一','周二','周三','周四','周五','周六','周日'] as const
function occurrence(e:Entry,day:Date){
  const r=e.rule
  if(e.paused||r?.completedAt!=null)return Infinity
  if(r?.snoozeAt!=null||r?.pendingAt!=null)return r.snoozeAt??r.pendingAt!
  if(r&&(r.date?r.date!==date(day):!r.days.includes(days[(day.getDay()+6)%7])))return Infinity
  const [h,m]=e.when.split(':').map(Number)
  const at=new Date(day);at.setHours(h,m,0,0)
  return +at<=(r?.lastOccurrence??-1)||+at<(e.created??0)?Infinity:+at
}
export function nextTime(e:Entry,now:Date){
  const start=+now-now.getSeconds()*1000-now.getMilliseconds()
  const day=e.rule?.date?new Date(e.rule.date+'T00:00:00'):new Date(now)
  for(let i=0;i<=7;i++){
    const t=occurrence(e,day)
    if(Number.isFinite(t)&&t>=start)return t
    if(e.rule?.date)break
    day.setDate(day.getDate()+1)
  }
  return Infinity
}
export function alarmLabel(e:Entry,now:Date){
  const t=new Date(nextTime(e,now)), tomorrow=new Date(now)
  tomorrow.setDate(now.getDate()+1)
  if(!Number.isFinite(+t))return ''
  const label=date(t)===date(now)?'今天':date(t)===date(tomorrow)?'明天':date(t)
  return label+' '+pad(t.getHours())+':'+pad(t.getMinutes())
}
export function nextEntry(entries:Entry[],dates:boolean,now:Date) {
  if(!dates)return entries.map(e=>({e,t:nextTime(e,now)})).filter(r=>Number.isFinite(r.t)).sort((a,b)=>a.t-b.t)[0]?.e
  const sorted=entries.filter(e=>!e.paused&&e.when>=date(now)).sort((a,b)=>a.when.localeCompare(b.when))
  return sorted.find(e=>e.pinned)||sorted[0]
}
export function due(entries:Entry[],now:Date,seen:string[]) {
  return entries.filter(e=>{
    if(e.paused || seen.includes(identity(e)))return false
    const prev=new Date(now);prev.setDate(prev.getDate()-1)
    const t=occurrence(e,now)
    const at=t>+now?occurrence(e,prev):t
    const age=+now-at
    return age>=0 && age<30*60000
  })
}
