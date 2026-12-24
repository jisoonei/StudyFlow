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
    if(match){choose(match.id);open(false);return}
    setBusy(true)
    try {
      const color='#A78BDC'
      const id=await api.createCollection(label)
      onCreated({id,name:label,color})
      choose(id);open(false);setName('')
    } catch { Taro.showToast({title:'分组未能保存，请重试',icon:'none'}) }
    finally {setBusy(false)}
  }
  return <View style={{marginTop:'24rpx'}}>
    <Text>分组（选填）</Text>
    <View className="sf-chips">
      <View className={'sf-chip'+(value==null?' sf-chip--active':'')} onClick={()=>choose(null)}>不选分组</View>
      {items.map(s=><View key={s.id} className={'sf-chip'+(value===s.id?' sf-chip--active':'')}
        onClick={()=>choose(s.id)}>{s.name}</View>)}
      <View className="sf-chip" onClick={()=>ready&&!busy&&open(!adding)}>{!ready?'分组加载中':adding?'取消新建':'＋ 新建分组'}</View>
    </View>
    {adding&&<View className="sf-row">
      <Input className="sf-input" maxlength={20} placeholder="分组名称" value={name} onInput={e=>setName(e.detail.value)}/>
      <Text className="sf-link" style={{flexShrink:0}} onClick={add}>{busy?'保存中':'保存并选择'}</Text>
    </View>}
  </View>
}
