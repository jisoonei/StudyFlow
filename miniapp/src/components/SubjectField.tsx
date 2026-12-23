import HelpSheet from './HelpSheet'
import { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../api/client'
import type { Subject } from '../api/types'

export default function SubjectField({items,value,onChange,onCreated,owner,ready=true}:{
  items:Subject[]; value?:number|null; onChange:(id:number|null)=>void;
  onCreated:(item:Subject)=>void; owner:string; ready?:boolean
}) {
  const key = 'sf_collection_help:v1:'+encodeURIComponent(owner)
  const [help,show] = useState<'manual'|'create'|null>(null)
  function startAdding(){
    if (!ready || busy) return
    if (!adding && owner && !items.length) {
      try {
        if (!Taro.getStorageSync(key)) { show('create'); return }
      } catch { /* Keep creation available without storage. */ }
    }
    open(!adding)
  }
  function closeHelp(){
    try { if(owner) Taro.setStorageSync(key,true) } catch { /* optional */ }
    if(help==='create') open(true)
    show(null)
  }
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
      const id=await api.createCollection(label)
      onCreated({id,name:label,color})
      choose(id);open(false);setName('')
    } catch { Taro.showToast({title:'集合未能保存，请重试',icon:'none'}) }
    finally {setBusy(false)}
  }
  return <View style={{marginTop:'24rpx'}}>
    <View className="sf-row"><Text>集合（选填）</Text>
      <Text className="sf-link" onClick={()=>show('manual')}>集合说明</Text></View>
    {help&&<HelpSheet title="集合说明" close={closeHelp} action={help==='create'?'继续新建':'知道了'}>
      <View>集合可以整理待办、统计专注时长，例如运动、工作或阅读。</View>
      <View className="sf-muted">不选集合也能专注，时长照常计入总数。</View>
    </HelpSheet>}
    <View className="sf-chips">
      <View className={'sf-chip'+(value==null?' sf-chip--active':'')} onClick={()=>choose(null)}>不选集合</View>
      {items.map(s=><View key={s.id} className={'sf-chip'+(value===s.id?' sf-chip--active':'')}
        onClick={()=>choose(s.id)}>{s.name}</View>)}
      <View className="sf-chip" onClick={startAdding}>{!ready?'集合加载中':adding?'取消新建':'＋ 新建集合'}</View>
    </View>
    {adding&&<View className="sf-row">
      <Input className="sf-input" maxlength={12} placeholder="集合名称" value={name} onInput={e=>setName(e.detail.value)}/>
      <Text className="sf-link" style={{flexShrink:0}} onClick={add}>{busy?'保存中':'保存并选择'}</Text>
    </View>}
  </View>
}
