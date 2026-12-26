import Taro from '@tarojs/taro'
import { Entry, studyKey, validEntry } from './schedule'
import { empty, stable, type Schedule } from './organizerMerge'

export type Cache = { base:Schedule; local:Schedule; pin?:string }
const key=(owner:string)=>'sf_agenda:v2:'+encodeURIComponent(owner)
const id=()=> 'wx-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
const days=['周一','周二','周三','周四','周五','周六','周日'] as const

function encode(owner:string,cache:Cache,dates:boolean,rows:Entry[]):Cache{
  if(!rows.every(e=>validEntry(e,dates)))throw Error('时间无效')
  const local={...cache.local}
  if(dates){
    local.countdowns=rows.map(e=>({id:e.id||id(),name:e.title,date:e.when}))
    return {...cache,local,pin:local.countdowns[rows.findIndex(e=>e.pinned)]?.id}
  }
  const original=new Map(local.reminders.map(r=>[r.id,r]))
  local.reminders=rows.map(e=>{
    const old=e.id?original.get(e.id):undefined
    if(old){
      if(old.enabled===!e.paused)return old
      const {pendingAt,snoozeAt,...kept}=old
      return {...kept,enabled:!e.paused}
    }
    return {id:id(),title:e.title,time:e.when,createdAt:e.created,enabled:!e.paused,
      days:[...days],message:'',link:e.taskId?{kind:'task',taskId:e.taskId,owner}:undefined}
  })
  return {...cache,local}
}

export function cacheFor(owner:string):Cache{
  if(!owner)throw Error('未登录')
  const stored=Taro.getStorageSync(key(owner))
  if(stored!==''&&stored!=null){
    for(const part of [stored.local,stored.base]){
      if(!Array.isArray(part?.reminders)||!Array.isArray(part?.countdowns))throw Error('本机日程损坏')
    }
    return stored
  }
  let cache:Cache={base:empty,local:empty}
  // Assign stable IDs before any network operation. Keep v1 intact for recovery.
  for(const dates of [false,true]){
    const raw=Taro.getStorageSync(studyKey(owner,dates))
    if(raw===''||raw==null)continue
    if(!Array.isArray(raw))throw Error('无法读取本机日程')
    cache=encode(owner,cache,dates,raw)
  }
  Taro.setStorageSync(key(owner),cache)
  return cache
}

export function accept(owner:string,before:Cache,saved:Schedule){
  const latest=cacheFor(owner)
  // If the user edited while a PUT was in flight, acknowledge only the exact
  // submitted edits. Do not mark unseen remote inserts as locally deleted.
  if(stable(latest.local)!==stable(before.local)){
    const next={...latest.local}
    for(const key of ['reminders','countdowns'] as const){
      const original=new Map<string,unknown>(before.local[key].map(x=>[x.id,x]))
      const changed=new Set<string>()
      for(const row of latest.local[key]){
        if(stable(original.get(row.id))!==stable(row))changed.add(row.id)
        original.delete(row.id)
      }
      for(const id of original.keys())changed.add(id)
      Object.assign(next,{[key]:[...saved[key].filter(x=>!changed.has(x.id)),...latest.local[key].filter(x=>changed.has(x.id))]})
    }
    Taro.setStorageSync(key(owner),{...latest,base:saved,local:next})
  }else Taro.setStorageSync(key(owner),{...latest,base:saved,local:saved})
  Taro.eventCenter.trigger('sf-agenda-change')
}

export function readAgenda(owner:string,dates:boolean):Entry[] {
  if(!owner)return []
  const {local,pin}=cacheFor(owner)
  const rows:Entry[]=dates?local.countdowns.map(c=>({id:c.id,title:c.name,when:c.date,pinned:c.id===pin})):
    local.reminders.map(r=>({id:r.id,title:r.title,when:r.time,created:r.createdAt,paused:!r.enabled,
      taskId:r.link?.kind==='task'?r.link.taskId:undefined,rule:r}))
  return rows.sort((a,b)=>a.when.localeCompare(b.when))
}
export function updateAgenda(owner:string,dates:boolean,change:(rows:Entry[])=>Entry[]){
  const next=encode(owner,cacheFor(owner),dates,change(readAgenda(owner,dates)))
  Taro.setStorageSync(key(owner),next)
  Taro.eventCenter.trigger('sf-agenda-change')
  Taro.eventCenter.trigger('sf-agenda-dirty')
  return readAgenda(owner,dates)
}
