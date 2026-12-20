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
  const key = 'sf_subject_help:v1:'+encodeURIComponent(owner)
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
      const id=await api.createSubject(label,color)
      onCreated({id,name:label,color})
      choose(id);open(false);setName('')
    } catch { Taro.showToast({title:'科目未能保存，请重试',icon:'none'}) }
    finally {setBusy(false)}
  }
  return <View style={{marginTop:'24rpx'}}>
    <View className="sf-row"><Text>科目（选填）</Text>
      <Text className="sf-link" onClick={()=>show('manual')}>科目有什么用？</Text></View>
    {help&&<HelpSheet title="科目帮你看清时间花在哪" close={closeHelp} action={help==='create'?'继续新建':'知道了'}>
      <View>集合用来整理待办，比如「期末复习」。</View>
      <View>科目用来统计时间。给「练听力」选上英语，专注 20 分钟并保存，本周英语就多记 20 分钟。</View>
      <View className="sf-muted">不选科目也能专注，时长照常计入总数。</View>
    </HelpSheet>}
    <View className="sf-chips">
      <View className={'sf-chip'+(value==null?' sf-chip--active':'')} onClick={()=>choose(null)}>不选科目</View>
      {items.map(s=><View key={s.id} className={'sf-chip'+(value===s.id?' sf-chip--active':'')}
        onClick={()=>choose(s.id)}>{s.name}</View>)}
      <View className="sf-chip" onClick={startAdding}>{!ready?'科目加载中':adding?'取消新建':'＋ 新建科目'}</View>
    </View>
    {adding&&<View className="sf-row">
      <Input className="sf-input" maxlength={12} placeholder="科目名称" value={name} onInput={e=>setName(e.detail.value)}/>
      <Text className="sf-link" style={{flexShrink:0}} onClick={add}>{busy?'保存中':'保存并选择'}</Text>
    </View>}
  </View>
}
