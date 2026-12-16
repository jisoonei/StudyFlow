// Device-local dates match the web reminder clock. Compare civil dates, not elapsed hours.
export type Entry = { title:string; when:string; taskId?:number; created?:number; paused?:boolean; pinned?:boolean }
const pad = (n:number) => String(n).padStart(2,'0')
export const date = (d:Date) => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
export const studyKey = (owner:string,dates:boolean) =>
  'sf_schedule:v1:'+encodeURIComponent(owner)+(dates?':dates':':alarms')
export const identity = (e:Entry) => JSON.stringify([e.when,e.title,e.taskId,e.created])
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
export function nextEntry(entries:Entry[],dates:boolean,now:Date) {
  const time=dates?date(now):pad(now.getHours())+':'+pad(now.getMinutes())
  const sorted=entries.filter(e=>!e.paused).sort((a,b)=>a.when.localeCompare(b.when))
  if(dates){const pin=sorted.find(e=>e.pinned&&e.when>=time);if(pin)return pin}
  return sorted.find(e=>e.when>=time) || (!dates?sorted[0]:undefined)
}
export function due(entries:Entry[],now:Date,seen:string[]) {
  return entries.filter(e=>{
    if(e.paused || seen.includes(identity(e)))return false
    const [h,m]=e.when.split(':').map(Number)
    const at=new Date(now)
    at.setHours(h,m,0,0)
    const age=now.getTime()-at.getTime()
    return age>=0 && age<30*60000 && (e.created||0)<at.getTime()+60000
  })
}
