import { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../api/client'
import type { Subject } from '../api/types'

export default function SubjectField({items,value,onChange,onCreated,owner}:{
  items:Subject[]; value?:number|null; onChange:(id:number|null)=>void;
  onCreated:(item:Subject)=>void; owner:string
}) {
  const key = 'sf_subject_help:v1:'+encodeURIComponent(owner)
  const [help,show] = useState(()=>{try{return !Taro.getStorageSync(key)}catch{return true}})
  const [adding,open] = useState(false)
  const [name,setName] = useState('')
  const [busy,setBusy] = useState(false)
  function choose(id:number|null) {
    onChange(id)
    try{Taro.setStorageSync(key,true)}catch{/* Optional hint only. */}
  }
  async function add(){
    const label=name.trim()
    if(!label||busy)return
    const match=items.find(s=>s.name===label)
    if(match){choose(match.id);open(false);return}
    setBusy(true)
    try {
      const color='#A78BDC'
      const id=await api.createSubject(label,color)
      onCreated({id,name:label,color})
      choose(id);open(false);setName('')
    } catch { Taro.showToast({title:'科目未能保存，请重试',icon:'none'}) }
    finally {setBusy(false)}
  }
  return <View style={{marginTop:'24rpx'}}>
    <View className="sf-row"><Text>科目（选填）</Text>
      <Text className="sf-link" onClick={()=>show(!help)}>{help?'收起说明':'有什么区别？'}</Text></View>
    {help&&<View className="sf-muted">集合整理待办，科目统计实际学习时间。比如选「英语」，专注结束后就能看到本周英语学了多久。</View>}
    <View className="sf-chips">
      <View className={'sf-chip'+(value==null?' sf-chip--active':'')} onClick={()=>choose(null)}>不选科目</View>
      {items.map(s=><View key={s.id} className={'sf-chip'+(value===s.id?' sf-chip--active':'')}
        onClick={()=>choose(s.id)}>{s.name}</View>)}
      <View className="sf-chip" onClick={()=>open(!adding)}>{adding?'取消新建':'＋ 新建科目'}</View>
    </View>
    {adding&&<View className="sf-row">
      <Input className="sf-input" maxlength={12} placeholder="科目名称" value={name} onInput={e=>setName(e.detail.value)}/>
      <Text className="sf-link" style={{flexShrink:0}} onClick={add}>{busy?'保存中':'保存并选择'}</Text>
    </View>}
  </View>
}
