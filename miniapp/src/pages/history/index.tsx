import { itemNames } from '../../lib/focusItems'
import Prep from '../../components/Prep'
import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { api } from '../../api/client'
import { studyDay, studyTime, summarize } from '../../lib/study'
import { useVisibleData } from '../../lib/useVisibleData'

async function loadHistory() {
  const [events, subjects, tasks, collections] = await Promise.all([api.getSessions(), api.listSubjects(),api.listTasks(),api.listCollections()])
  const names = new Map(collections.map((s) => [s.id, s.name]))
  const now = Date.now()
  const stats = summarize(events, now)
  return { resolve:itemNames(subjects,tasks),tasks,catalog:subjects, asOf:studyDay(now), ...stats, names }
}

export default function HistoryPage() {
  const { token } = useAuth()
  return token ? <History key={token} /> : <EmptyState text="请先登录" />
}

function History() {
  const { data, failed, refresh } = useVisibleData(loadHistory)
  const { username } = useAuth()
  const [recent,setRecent]=useState(false)
  const [limit, setLimit] = useState(3)
  if (!data)
    return (
      <View className="sf-page">
        {failed ? (
          <AppButton ghost onClick={refresh}>
            读取失败，点击重试
          </AppButton>
        ) : (
          <EmptyState text="正在读取专注记录…" />
        )}
      </View>
    )
  if (!data.rows.length)
    return (
      <View className="sf-page">
        <EmptyState text="还没有已保存的专注记录" />
        <AppButton ghost onClick={refresh}>
          刷新记录
        </AppButton>
      </View>
    )
  const dates=Array.from(new Set(data.rows.map(r=>studyDay(r.at))))
  const shown=new Set(dates.slice(0,limit))
  const visible=data.rows.filter(r=>shown.has(studyDay(r.at)))
  return (
    <View className="sf-page sf-study">
      <View className="pr-row">
        <PageHeader title={recent?'专注明细':'专注统计'} />
        <Text className="pr-action" onClick={()=>setRecent(!recent)}>{recent?'专注统计 ›':'专注明细 ›'}</Text>
      </View>
      {!recent?<Prep tasks={data.tasks} rows={data.rows} subjects={data.catalog} today={data.asOf} owner={username} />:<Card>
        <View className="sf-row">
          <Text>专注记录</Text>
          <Text className="sf-muted">累计 {data.total} 分钟</Text>
        </View>
        {visible.map((r) => (
          <View key={r.id} className="study-line">
            <View className="sf-row">
              <Text className="study-title">
                {data.resolve(r)}
              </Text>
              <Text>{r.duration} 分钟</Text>
            </View>
            <View className="sf-muted">
              {studyTime(r.at)} · {data.names.get(r.collectionId??-1)||r.collectionNameSnapshot||'未分组'}
            </View>
          </View>
        ))}
        {limit < dates.length && (
          <AppButton ghost onClick={() => setLimit((n) => n + 7)}>
            显示更多
          </AppButton>
        )}
      </Card>}
      <AppButton ghost onClick={refresh}>
        刷新记录
      </AppButton>
    </View>
  )
}
