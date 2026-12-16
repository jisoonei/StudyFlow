import { View, Image, Text } from '@tarojs/components'
import Taro, { useDidHide, useDidShow } from '@tarojs/taro'
import { useCallback, useState, useEffect } from 'react'
import { useAuth } from '../../lib/auth'
import { readAgenda } from '../../lib/localAgenda'
import { nextEntry, remaining } from '../../lib/schedule'
import bell from '../../assets/tabs/bell.png'
import date from '../../assets/tabs/date.png'
import './style.scss'

export function Links({tasks}:{tasks?:{id:number}[]}) {
  const {username}=useAuth()
  const [now,tick]=useState(()=>new Date())
  const refresh=useCallback(()=>tick(new Date()),[])
  const [visible,setVisible]=useState(true)
  useDidShow(()=>setVisible(true))
  useDidHide(()=>setVisible(false))
  useEffect(()=>{
    if(!visible)return
    refresh()
    Taro.eventCenter.on('sf-agenda-change',refresh)
    const timer=setInterval(refresh,60000)
    return ()=>{clearInterval(timer);Taro.eventCenter.off('sf-agenda-change',refresh)}
  },[refresh,visible])
  return <View className="quick-line">{[false,true].map(dates=>{
    const mode=dates?'date':'bell'
    let hint='',detail=''
    try{
      const all=readAgenda(username,dates)
      const entries=all.filter(e=>!e.taskId||tasks?.some(t=>t.id===e.taskId))
      const next=nextEntry(entries,dates,now)
      const clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0')
      hint=next ? (dates?remaining(next,now):(next.when<clock?'明天 ':'今天 ')+next.when)
        : all.length ? dates?'均已结束':!tasks?'正在核对待办':'暂无启用提醒' : dates?'＋ 添加倒数日':'＋ 添加提醒'
      detail=next?.title||''
      if(all.length>1) hint+=' · 共'+all.length+'项'
    }catch{hint='读取失败，点击重试'}
    return <View key={mode} className="agenda-link" onClick={()=>Taro.navigateTo({url:'/pages/hub/index?mode='+mode})}>
      <View><Image src={dates?date:bell} mode="aspectFit" className="sf-tile"/><Text>{dates?'倒数日':'学习提醒'}</Text></View>
      <View className="agenda-hint">{hint}</View>
      {detail&&<View className="agenda-hint">{detail}</View>}
    </View>
  })}</View>
}
