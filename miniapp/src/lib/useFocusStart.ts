import { useEffect, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { api } from '../api/client'
import { useAuth } from './auth'
import { iso, parseDay } from './prep'
import { syncStart, type Start, type StartState } from './focusStart'

function valid(value:Start,today:number){
  if(value===null)return true
  const day=typeof value==='string'?parseDay(value):null
  return day!==null&&day<=today
}

export function useFocusStart(owner:string,today:number){
  const {token}=useAuth()
  const key='sf_prep_start:v2:'+encodeURIComponent(owner)
  const [initial]=useState<StartState>(()=>{
    try {
      const cached=Taro.getStorageSync(key)
      if(cached&&valid(cached.value,today)&&valid(cached.base,today))return cached
      const old=Taro.getStorageSync('sf_prep_start:v1:'+encodeURIComponent(owner))
      if(old&&valid(old,today))return {value:old,base:null}
    } catch { /* Cloud read still works with storage unavailable. */ }
    return {value:null,base:null}
  })
  const [saved,save]=useState<Start>(initial.value)
  const state=useRef(initial)
  const trigger=useRef(()=>{})
  function apply(next:StartState){
    state.current=next
    save(next.value)
    try { Taro.setStorageSync(key,next) }
    catch { Taro.showToast({title:'本机缓存失败',icon:'none'}) }
  }
  useEffect(()=>{
    if(!owner||!token)return
    let active=true, running=false, queued=false, verified=false
    async function run(){
      if(!active)return
      if(running){queued=true;return}
      running=true
      const before=state.current
      const current=()=>active&&state.current===before
      try {
        const next=await syncStart(before,{
          current,
          read:async()=>{
            if(!verified){
              const me=await api.me(token)
              if(me.username!==owner||!current())throw Error('account changed')
              verified=true
            }
            const doc=await api.readOrganizer(token)
            if(!valid(doc.start,today)||!Number.isSafeInteger(doc.revision)||
               !Array.isArray(doc.reminders)||!Array.isArray(doc.countdowns))throw Error('invalid organizer')
            return doc
          },
          write:async doc=>{
            const result=await api.writeOrganizer(token,doc)
            if(result.revision!==doc.revision+1)throw Error('unconfirmed write')
          },
          choose:async(local,cloud)=>{
            const result=await Taro.showModal({title:'累计起始日期',content:'本机 '+(local??'默认')+' · 云端 '+(cloud??'默认'),
              confirmText:'用本机',cancelText:'用云端'})
            if(!result.confirm&&!result.cancel)throw Error('cancelled')
            return result.confirm?local:cloud
          }
        })
        if(next&&current())apply(next)
        // Another selection arrived while an earlier save was being acknowledged.
        else if(active&&next&&state.current!==before&&next.value===before.value){
          apply({...state.current,base:next.value})
        }
      } catch {
        if(current()&&before.value!==before.base) Taro.showToast({title:'起始日期待同步',icon:'none'})
      } finally {
        running=false
        if(queued&&active){queued=false;void run()}
      }
    }
    trigger.current=()=>void run()
    void run()
    return ()=>{active=false}
  },[owner,token,today])
  function remember(day:number|null){
    apply({value:day===null?null:iso(day),base:state.current.base})
    trigger.current()
  }
  return {saved:saved===null?null:parseDay(saved),remember}
}
