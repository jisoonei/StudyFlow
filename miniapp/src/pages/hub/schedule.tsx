import { useState, useCallback, useEffect } from 'react'
import { View, Text, Input, Picker } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { PageHeader, Card, AppButton } from '../../components/ui'
import { date, remaining, identity, Entry } from '../../lib/schedule'
import { readAgenda, updateAgenda } from '../../lib/localAgenda'
import { useVisibleData } from '../../lib/useVisibleData'
import { openFocus } from '../../lib/openFocus'
import {useAuth} from '../../lib/auth'
import { api } from '../../api/client'

export function Schedule({owner,countdown,taskId}:{owner:string;countdown:boolean;taskId?:number}){
  const {token}=useAuth()
  const [template,setTemplate]=useState<string|null>(null)
  useEffect(()=>{
    if(countdown||process.env.TARO_ENV!=='weapp')return
    let active=true
    api.pushConfig(token).then(c=>{if(active)setTemplate(c.templateId)}).catch(()=>{})
    return ()=>{active=false}
  },[countdown,token])
  async function subscribe(id:string){
    if(!template)return
    try{
      const answer=await Taro.requestSubscribeMessage({tmplIds:[template]} as Parameters<typeof Taro.requestSubscribeMessage>[0])
      if((answer as unknown as Record<string,string>)[template]!=='accept')return
      await api.subscribeReminder(token,id,template)
      Taro.showToast({title:'已订阅下一次提醒',icon:'none'})
    }catch(e){Taro.showToast({title:(e as Error).message||'订阅失败',icon:'none'})}
  }
  const [title,setTitle]=useState('')
  const [when,setWhen]=useState(countdown?date(new Date()):'19:00')
  const [chosen,setChosen]=useState(taskId)
  const load=useCallback(async()=>({
    entries:readAgenda(owner,countdown),
    tasks:countdown?[]:await api.listTasks({status:'todo'}).catch(()=>null)
  }),[owner,countdown])
  const {data,failed,refresh}=useVisibleData(load)
  useEffect(()=>{
    const changed=()=>void refresh()
    Taro.eventCenter.on('sf-agenda-change',changed)
    return ()=>{Taro.eventCenter.off('sf-agenda-change',changed)}
  },[refresh])
  if(!data)return failed?<AppButton onClick={refresh}>本机日程读取失败，重试</AppButton>:<View>正在读取…</View>
  const {tasks,entries}=data
  const task=tasks?.find(t=>t.id===chosen)
  const note=(title:string)=>Taro.showToast({title,icon:'none'})
  function save(change:(rows:Entry[])=>Entry[]){
    try {updateAgenda(owner,countdown,change);return true}
    catch {note('未能保存，请检查本机存储');return false}
  }
  function add(){
    if(countdown && when<date(new Date()))return note('请重新选择日期')
    if(chosen&&!task)return note('请重新选择待办')
    const name=title.trim()||task?.title
    if(!name)return note('先填写名称')
    if(entries.some(e=>e.title===name&&e.when===when&&e.taskId===chosen))return note('已存在')
    if(save(rows=>[...rows,{title:name,when,created:Date.now(),taskId:chosen}]))setTitle('')
  }
  return <>
    <PageHeader title={countdown?'倒数日':'学习提醒'}/>
    <Card>
      {!countdown&&<Picker mode="selector" range={['不关联任务',...(tasks||[]).map(t=>t.title)]}
        value={(tasks||[]).findIndex(t=>t.id===chosen)+1} onChange={e=>setChosen(tasks?.[Number(e.detail.value)-1]?.id)}>
        <View className="study-link">{task?.title|| (chosen?'请重新选择待办':'关联待办（可选）')} ›</View>
      </Picker>}
      {tasks===null&&<View className="study-link" onClick={refresh}>待办读取失败，点此重试</View>}
      <Input className="sf-input" value={title} maxlength={32} placeholder={countdown?'事件名称':task?'默认使用任务名称':'提醒我做什么？'} onInput={e=>setTitle(e.detail.value)}/>
      {countdown?<Picker mode="date" value={when} start={date(new Date())} onChange={e=>setWhen(String(e.detail.value))}><View className="study-line study-link">目标日期　{when} ›</View></Picker>:
      <Picker mode="time" value={when} onChange={e=>setWhen(String(e.detail.value))}><View className="study-line study-link">每天　{when} ›</View></Picker>}
      <AppButton onClick={add}>{countdown?'添加倒数日':'新建提醒'}</AppButton>
    </Card>
    {entries.map(e=>{
      const same=(r:Entry)=>identity(e)===identity(r)
      const linked=tasks?.find(t=>t.id===e.taskId)
      const inactive=e.taskId!=null&&!linked
      return <Card key={identity(e)}><View className="sf-row"><Text className="study-title">{e.title}</Text>
        <Text className="study-link">{countdown?remaining(e,new Date()):e.when}</Text></View>
        <View className="sf-row study-line"><Text className="sf-muted">{countdown?e.when:inactive?(tasks?'任务已结束 · 不再提醒':'待办待核实'):linked?'关联 · '+linked.title:e.rule?.date||(e.rule?.days.length===7?'每天':e.rule?.days.join('、')||'每天')}</Text>
          <Text onClick={()=>Taro.showModal({title:'确认删除？',content:e.title}).then(r=>{if(r.confirm)save(rows=>rows.filter(x=>!same(x)))})}>删除</Text>
        </View>
        {countdown&&e.when>=date(new Date())&&<Text className="study-link" onClick={()=>save(rows=>rows.map(x=>({...x,pinned:same(x)&&!e.pinned})))}>{e.pinned?'取消置顶':'首页置顶'}</Text>}
        {!countdown&&!inactive&&<View className="sf-row study-line">
          <Text className="study-link" onClick={()=>save(rows=>rows.map(x=>same(x)?{...x,paused:!x.paused}:x))}>{e.paused?'恢复提醒':'暂停提醒'}</Text>
          {template&&e.id&&!e.paused&&<Text className="study-link" onClick={()=>subscribe(e.id!)}>订阅一次</Text>}
          <Text className="study-link" onClick={()=>openFocus(owner,e.taskId)}>准备专注 ›</Text>
        </View>}
      </Card>
    })}
  </>
}
