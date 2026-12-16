import { useCallback, useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

import { summarize } from '../../lib/study'
import { analyze } from '../../lib/analysis'
import { api, ApiError } from '../../api/client'
import type { Subject } from '../../api/types'
import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'

const PALETTE = ['#7C5CD6', '#F2A0B6', '#7BC7B0', '#F5C26B', '#8FB8F0', '#B9A6E8']

export default function SubjectsPage() {
  const [items, setItems] = useState<Subject[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [color, setColor] = useState(PALETTE[0])
  const [editId,edit]=useState<number|null>(null)
  const [week,setWeek]=useState(0)
  const [minutes,setMinutes]=useState(new Map<string,number>())
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [subjects,events]=await Promise.all([api.listSubjects(),api.getSessions()])
      const now=Date.now()
      const stats=summarize(events,now)
      setItems(subjects)
      setWeek(stats.week)
      setMinutes(new Map(analyze(stats,subjects,null,now).groups.map(g=>[g.key,g.minutes])))
    } catch (err) {
      if (err instanceof ApiError && err.stale) return
      setError((err as Error).message || '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useDidShow(() => {
    load()
  })

  const create = async () => {
    const value = name.trim()
    if (!value) {
      Taro.showToast({ title: '请输入科目名称', icon: 'none' })
      return
    }
    try {
      setLoading(true)
      if(editId!=null) await api.updateSubject(editId,value,color)
      else await api.createSubject(value, color)
      edit(null)
      setName('')
      await load()
    } catch (err) {
      if (err instanceof ApiError && err.stale) return
      Taro.showToast({ title: (err as Error).message || '创建失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const remove = async (id: number) => {
    try {
      setLoading(true)
      await api.deleteSubject(id)
      setConfirmId(null)
      if(editId===id){ edit(null); setName('') }
      await load()
    } catch (err) {
      if (err instanceof ApiError && err.stale) return
      Taro.showToast({ title: (err as Error).message || '删除失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className="sf-page">
      <PageHeader title="本周各科学了多久？" subtitle="在待办或自由专注中选科目，保存后按实际学习时间统计。" />

      <Card>
        <Input
          className="sf-input"
          placeholder="科目名称"
          value={name}
          maxlength={12}
          onInput={(e) => setName(e.detail.value)}
        />
        <View className="sf-chips">
          {PALETTE.map((item) => (
            <View
              key={item}
              className={`sf-color${color === item ? ' sf-color--active' : ''}`}
              style={{ background: item }}
              onClick={() => setColor(item)}
            />
          ))}
        </View>
        <AppButton loading={loading} onClick={create}>
          {editId==null?'新建科目':'保存修改'}
        </AppButton>
        {editId!=null&&<Text className="sf-link" onClick={()=>{edit(null);setName('')}}>取消编辑</Text>}
      </Card>

      <Card>
        {!error&&!loading&&<View className="sf-muted">本周共 {week} 分钟 · 含未归科记录</View>}
        {error ? <View className="sf-muted">{error}</View> : null}
        {!loading && !items.length ? <EmptyState text="还没有科目" /> : null}

        {items.map((item) => (
          <View key={item.id} className="sf-list-row">
            <View className="sf-list-row__main">
              <View className="sf-row" style={{justifyContent:"flex-start",gap:"12rpx"}}>
                <View className="sf-color" style={{ background: item.color }} />
                <Text className="sf-list-row__title">{item.name}</Text>
              </View>
              <View className="sf-muted">{minutes.get(String(item.id))||0} 分钟 · {week?Math.round((minutes.get(String(item.id))||0)*100/week):0}%</View>
              <View style={{height:'10rpx',borderRadius:'10rpx',background:'#E9E7F3',marginTop:'10rpx'}}>
                <View style={{height:'100%',borderRadius:'10rpx',background:item.color,width:(week?(minutes.get(String(item.id))||0)*100/week:0)+'%'}}/>
              </View>
            </View>
            <View className="sf-list-row__actions">
              <Text className="sf-link" onClick={()=>Taro.showActionSheet({itemList:['修改名称和颜色','删除科目']}).then(r=>{
                if(r.tapIndex===1){setConfirmId(item.id);return}
                edit(item.id); setName(item.name);setColor(item.color)
                void Taro.pageScrollTo({scrollTop:0,duration:180})
              }).catch(()=>{})}>•••</Text>
            </View>

            {confirmId === item.id ? (
              <View className="sf-confirm">
                <Text className="sf-muted">删除科目「{item.name}」？历史记录不会删除</Text>
                <View className="sf-list-row__actions">
                  <Text className="sf-link" onClick={() => setConfirmId(null)}>
                    取消
                  </Text>
                  <Text className="sf-link sf-link--danger" onClick={() => remove(item.id)}>
                    确认删除
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        ))}
      </Card>
    </View>
  )
}
