import { useEffect, useState } from 'react'
import { View, Text, Input, Picker } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { PageHeader, Card, AppButton } from '../../components/ui'
type Entry = {title:string; when:string}
const key=(dates:boolean)=>'sf_preview_v1_'+(dates?'dates':'alarms')
function load(dates:boolean):Entry[]{return Taro.getStorageSync(key(dates))||[]}
const pad=(n:number)=>String(n).padStart(2,'0')
function date(d:Date){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function days(when:string,now:Date){return Math.round((Date.parse(when)-Date.parse(date(now)))/86400000)}
export function Schedule({countdown}:{countdown:boolean}){
  const [title,setTitle]=useState('')
  const [when,setWhen]=useState(countdown?date(new Date()):'19:00')
  const [entries,setEntries]=useState(()=>load(countdown))
  const save=(next:Entry[])=>{
    try {Taro.setStorageSync(key(countdown),next);setEntries(next);return true}
    catch {Taro.showToast({title:'保存失败，请重试',icon:'none'});return false}
  }
  function add(){
    if(!title.trim())return Taro.showToast({title:'先填写名称',icon:'none'})
    if(entries.some(e=>e.title===title.trim()&&e.when===when))return Taro.showToast({title:'已存在',icon:'none'})
    if(save([...entries,{title:title.trim(),when}].sort((a,b)=>a.when.localeCompare(b.when))))setTitle('')
  }
  return <>
    <PageHeader title={countdown?'考试倒数日':'学习提醒'} subtitle={countdown?'按本机日期计算 · 仅保存在本机':'每天提醒 · 仅在体验包前台提示，不发送微信推送'}/>
    <Card>
      <Input className="sf-input" value={title} maxlength={32} placeholder={countdown?'考试或目标名称':'提醒我做什么？'} onInput={e=>setTitle(e.detail.value)}/>
      {countdown?<Picker mode="date" value={when} start={date(new Date())} onChange={e=>setWhen(String(e.detail.value))}><View className="study-line study-link">目标日期　{when} ›</View></Picker>:
      <Picker mode="time" value={when} onChange={e=>setWhen(String(e.detail.value))}><View className="study-line study-link">每天　{when} ›</View></Picker>}
      <AppButton onClick={add}>{countdown?'添加倒数日':'新建提醒'}</AppButton>
    </Card>
    {entries.map((e,i)=>{
      const n=countdown?days(e.when,new Date()):0
      return <Card key={i}><View className="sf-row"><Text className="study-title">{e.title}</Text>
        <Text className="study-link">{countdown?(n>0?'还有 '+n+' 天':n===0?'就是今天':'已过 '+(-n)+' 天'):e.when}</Text></View>
        <View className="sf-row study-line"><Text className="sf-muted">{countdown?e.when:'每天'}</Text>
          <Text onClick={()=>Taro.showModal({title:'确认删除？',content:e.title}).then(r=>{if(r.confirm)save(entries.filter(x=>x!==e))})}>删除</Text>
        </View></Card>
    })}
  </>
}
export function useAlerts(){
  useEffect(()=>{
    const check=()=>{
      const now=new Date()
      const time=pad(now.getHours())+':'+pad(now.getMinutes())
      const due=load(false).filter(e=>e.when===time)
      const marker='sf_preview_v1_seen'
      if(!due.length||Taro.getStorageSync(marker)===date(now)+time)return
      Taro.setStorageSync(marker,date(now)+time)
      Taro.showModal({title:'学习提醒',content:due.map(e=>e.title).join('、'),showCancel:false})
    }
    let id:ReturnType<typeof setInterval>|undefined
    const stop=()=>{if(id)clearInterval(id);id=undefined}
    const start=()=>{stop();check();id=setInterval(check,10000)}
    start()
    Taro.onAppShow(start)
    Taro.onAppHide(stop)
    return ()=>{stop();Taro.offAppShow(start);Taro.offAppHide(stop)}
  },[])
}
