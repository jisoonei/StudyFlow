import { studyDay, summarize } from './study'
import type { Subject } from '../api/types'

const DAY = 86400000
type Rows = ReturnType<typeof summarize>['rows']
export type Mode = '累计'|'日'|'周'|'月'|'自定义'
export const iso = (day:number) => new Date(day*DAY).toISOString().slice(0,10)
export function parseDay(value:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const day = Date.parse(value+'T00:00:00Z')/DAY
  return Number.isInteger(day) && day>=0 && iso(day)===value ? day : null
}
export function duration(n:number) {
  if(n>0 && n<0.5) return '不足1分钟'
  const m=Math.round(n)
  return m<60 ? m+'分钟' : Math.floor(m/60)+'小时'+(m%60?m%60+'分钟':'')
}
export function bounds(mode:Mode, anchor:number, start:number, end:number, today:number) {
  const d = new Date(anchor*DAY)
  const monday = anchor-(d.getUTCDay()+6)%7
  const month = (n:number)=>Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n,1)/DAY
  const [from,to] = mode==='累计'?[start,today]:mode==='自定义'?[start,end]:
    mode==='月'?[month(0),month(1)-1]:mode==='周'?[monday,monday+6]:[anchor,anchor]
  return {from,to:Math.min(today,to)}
}
export function report(rows:Rows, subjects:Subject[], from:number, to:number) {
  if(!Number.isInteger(from)||!Number.isInteger(to)||from>to) throw Error('日期区间无效')
  const days=to-from+1
  const lookup=new Map(subjects.map(s=>[s.id,s]))
  const groups=new Map<number|null,{id:number|null;name:string;minutes:number;color:string}>()
  const hours=Array<number>(24).fill(0)
  const daily=new Map<number,number>()
  const selected:Rows=[]
  let total=0
  for(const row of rows) {
    const day=studyDay(row.at)
    if(day<from||day>to)continue
    selected.push(row)
    total+=row.duration
    daily.set(day,(daily.get(day)||0)+row.duration)
    hours[new Date(row.at+28800000).getUTCHours()]+=row.duration
    const id=row.collectionId??null
    const subject=id===null?null:lookup.get(id)
    const group=groups.get(id)??{id,name:subject?.name??(id===null?'未分类':row.collectionNameSnapshot||'已删除集合'),
      minutes:0,color:subject&&/^#[a-f0-9]{6}$/i.test(subject.color)?subject.color:'#A29AB7'}
    group.minutes+=row.duration
    groups.set(id,group)
  }
  // At most 31 bars. Short intervals retain daily detail, long ones use calendar months.
  const bins:{from:number;to:number;minutes:number}[]=[]
  for(let i=from;i<=to;){
    const date=new Date(i*DAY)
    const next=days<=31?i+1:days<=105?i+7:
      Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+Math.ceil(days/730),1)/DAY
    bins.push({from:i,to:Math.min(to,next-1),minutes:0})
    i=next
  }
  for(const [day,n] of daily){
    const bucket=bins.find(b=>day>=b.from&&day<=b.to)
    if(bucket)bucket.minutes+=n
  }
  let previous=0
  if(days<=366)for(const row of rows){
    const day=studyDay(row.at)
    if(day>=from-days&&day<from)previous+=row.duration
  }
  const comparable=days<=366 && rows.length>0 && studyDay(rows[rows.length-1].at)<=from-days
  return {total,days,active:daily.size,count:selected.length,selected,hours,bins,
    avg:total/days,activeAvg:total/(daily.size||1),delta:comparable?total-previous:null,
    groups:Array.from(groups.values()).sort((a,b)=>b.minutes-a.minutes)}
}

// Compare two complete seven-day windows ending yesterday.
export function change(rows:Rows,subjects:Subject[],from:number,today:number){
  if(today-from<14)return null
  const a=report(rows,subjects,today-14,today-8)
  const b=report(rows,subjects,today-7,today-1)
  if(!a.count&&!b.count)return null
  const diff=new Map<number|null,{name:string;delta:number}>()
  for(const g of a.groups)diff.set(g.id,{name:g.name,delta:-g.minutes})
  for(const g of b.groups)diff.set(g.id,{name:g.name,delta:(diff.get(g.id)?.delta||0)+g.minutes})
  const main=Array.from(diff.values()).sort((x,y)=>Math.abs(y.delta)-Math.abs(x.delta))[0]
  const describe=(n:number)=>n===0?'持平':(n>0?'多':'少')+duration(Math.abs(n))
  return '近 7 天比此前 7 天'+describe(b.total-a.total)+
    (main?.delta?'，变化最大的是'+main.name+'（'+describe(main.delta)+'）':'')+'。'
}
