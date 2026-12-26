import {useState} from 'react'
import {View, Text, Input} from '@tarojs/components'
import Taro, {useDidShow} from '@tarojs/taro'
import {api, ApiError} from '../../api/client'
import type {Subject} from '../../api/types'
import {AppButton, Card, PageHeader} from '../../components/ui'
import {palette,itemColor} from '../../lib/focusItems'

export default function SubjectsPage(){
  const [items,setItems]=useState<Subject[]>([])
  const [busy,setBusy]=useState(false)
  const [name,setName]=useState('')
  const [color,setColor]=useState<string>(palette[0][0])
  const [editing,edit]=useState<Subject>()
  const [archived,showArchive]=useState(false)
  function reset(rows:Subject[]){
    edit(undefined)
    setName('')
    setColor((palette.find(p=>!rows.some(s=>s.color===p[0]))??palette[rows.length%palette.length])[0])
  }
  async function refresh(write?:()=>Promise<unknown>){
    if(busy)return
    setBusy(true)
    try{
      if(write)await write()
      const rows=await api.listSubjects()
      setItems(rows)
      reset(rows)
    }catch(e){
      if(!(e instanceof ApiError && e.stale))Taro.showToast({title:'事项同步失败',icon:'none'})
    }finally{setBusy(false)}
  }
  useDidShow(()=>{void refresh()})
  function save(){
    const value=name.trim()
    if(!value)return
    if(items.some(s=>s.name.trim()===value&&s.id!==editing?.id)){
      Taro.showToast({title:'事项已存在',icon:'none'})
      return
    }
    void refresh(()=>editing?api.updateSubject(editing.id,value,color):api.createSubject(value,color))
  }
  return <View className="sf-page">
    <PageHeader title="管理事项"/>
    <Card>
      <Input className="sf-input" placeholder="事项名称" value={name} maxlength={20}
        disabled={busy} onInput={e=>setName(e.detail.value)}/>
      <View className="sf-chips">{palette.map(([hex])=>
        <View key={hex} className={'sf-color'+(hex===color?' sf-color--active':'')}
          style={{background:hex}} onClick={()=>setColor(hex)}/>)}</View>
      <AppButton loading={busy} onClick={save}>{editing?'保存修改':'新建事项'}</AppButton>
      {editing&&<Text className="sf-link" onClick={()=>reset(items)}>取消编辑</Text>}
    </Card>
    <Card>
      <View className="sf-chips">{[false,true].map(flag=>
        <View key={String(flag)} className={'sf-chip'+(archived===flag?' sf-chip--active':'')}
          onClick={()=>{reset(items);showArchive(flag)}}>{flag?'已归档':'使用中'}</View>)}</View>
      {items.filter(s=>!!s.archived===archived).map(s=>{
        const hex=palette.find(p=>p[0]===s.color)?.[0]??itemColor(s.name)[0]
        return <View key={s.id} className="sf-list-row">
          <View className="sf-list-row__main"><Text style={{color:hex}}>● </Text>{s.name}</View>
          {!archived&&<Text className="sf-link" onClick={()=>{edit(s);setName(s.name);setColor(hex)}}>编辑</Text>}
          <Text className="sf-link" onClick={()=>void refresh(()=>api.updateSubject(s.id,s.name,s.color,!archived))}>{archived?'恢复':'归档'}</Text>
        </View>
      })}
    </Card>
  </View>
}
