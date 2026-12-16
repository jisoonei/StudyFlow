import { useEffect } from 'react'
import Taro from '@tarojs/taro'
import { useAuth } from '../lib/auth'
import { api } from '../api/client'
import { readAgenda } from '../lib/localAgenda'
import { date,due,identity,studyKey } from '../lib/schedule'

export function Notices(){
  const {token,username}=useAuth()
  useEffect(()=>{
    if(!username||!token)return
    const key=studyKey(username,false)+':seen'
    let active=true, locked=false, last=''
    let id:ReturnType<typeof setInterval>|undefined
    const check=async()=>{
      if(!active||locked)return
      const now=new Date()
      const minute=date(now)+'-'+now.getHours()+':'+now.getMinutes()
      if(minute===last)return
      locked=true
      try{
        const entries=readAgenda(username,false)
        if(!entries.length){last=minute;return}
        const saved=Taro.getStorageSync(key)
        const seen:string[]=saved?.day===date(now)&&Array.isArray(saved.ids)?saved.ids:[]
        const candidates=due(entries,now,seen)
        if(!candidates.length){last=minute;return}
        const tasks=candidates.some(e=>e.taskId)?await api.listTasks({status:'todo'}):[]
        if(!active)return
        const current=readAgenda(username,false)
        const valid=candidates.filter(e=>current.some(x=>!x.paused&&identity(e)===identity(x)) &&
          (e.taskId==null||tasks.some(t=>t.id===e.taskId)))
        last=minute
        if(!valid.length)return
        const result=await Taro.showModal({title:'学习提醒',content:valid.map(e=>e.title).join('、'),confirmText:'查看提醒',cancelText:'知道了'})
        Taro.setStorageSync(key,{day:date(now),ids:[...seen,...valid.map(identity)]})
        if(active&&result.confirm){
          const pages=Taro.getCurrentPages()
          const page=pages[pages.length-1]
          if(page?.route!=='pages/hub/index'||page.options?.mode!=='bell')
            await Taro.navigateTo({url:'/pages/hub/index?mode=bell'})
        }
      }catch{last=minute}
      finally{locked=false}
    }
    const stop=()=>{active=false;clearInterval(id)}
    const start=()=>{stop();active=true;last='';void check();id=setInterval(check,15000)}
    const changed=()=>{last='';void check()}
    start()
    Taro.eventCenter.on('sf-agenda-change',changed)
    Taro.onAppShow(start)
    Taro.onAppHide(stop)
    return ()=>{stop();Taro.eventCenter.off('sf-agenda-change',changed);Taro.offAppShow(start);Taro.offAppHide(stop)}
  },[username,token])
  return null
}
