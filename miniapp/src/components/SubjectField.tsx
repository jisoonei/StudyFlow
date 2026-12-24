import {palette} from "../lib/focusItems"
import { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../api/client'
import type { Subject } from '../api/types'

export default function SubjectField({items,value,onChange,onCreated,ready=true}:{
  items:Subject[]; value?:number|null; onChange:(id:number|null)=>void;
  onCreated:(item:Subject)=>void; ready?:boolean
}) {
  const [adding,open] = useState(false)
  const [name,setName] = useState('')
  const [busy,setBusy] = useState(false)
  const choose=onChange
  async function add(){
    const label=name.trim()
    if(!label||busy)return
    const match=items.find(s=>s.name===label)
    if(match?.archived){Taro.showToast({title:"请先恢复已归档事项",icon:"none"});return}
    if(match){choose(match.id);open(false);return}
    setBusy(true)
    try {
      const color=(palette.find(p=>!items.some(s=>s.color===p[0]))??palette[items.length%palette.length])[0]
      const id=await api.createSubject(label,color)
      onCreated({id,name:label,color})
      choose(id);open(false);setName('')
    } catch { Taro.showToast({title:'事项未能保存，请重试',icon:'none'}) }
    finally {setBusy(false)}
  }
  return <View style={{marginTop:'24rpx'}}>
    <Text>事项（选填）</Text>
    <View className="sf-chips">
      <View className={'sf-chip'+(value==null?' sf-chip--active':'')} onClick={()=>choose(null)}>不选事项</View>
      {items.filter(s=>!s.archived||s.id===value).map(s=><View key={s.id} className={'sf-chip'+(value===s.id?' sf-chip--active':'')}
        onClick={()=>choose(s.id)}>{s.name}</View>)}
      <View className="sf-chip" onClick={()=>ready&&!busy&&open(!adding)}>{!ready?'事项加载中':adding?'取消新建':'＋ 新建事项'}</View>
    </View>
    {adding&&<View className="sf-row">
      <Input className="sf-input" maxlength={20} placeholder="事项名称" value={name} onInput={e=>setName(e.detail.value)}/>
      <Text className="sf-link" style={{flexShrink:0}} onClick={add}>{busy?'保存中':'保存并选择'}</Text>
    </View>}
  </View>
}
