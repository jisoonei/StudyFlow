import Prep from '../../components/Prep'
import { Footprint } from '../../components/Footprint'
import { analyze } from '../../lib/analysis'
import { Charts, Milestones } from '../../components/Insights'
import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { api } from '../../api/client'
import { studyDay, studyTime, summarize } from '../../lib/study'
import { useVisibleData } from '../../lib/useVisibleData'

async function loadHistory() {
  const [events, subjects, tasks] = await Promise.all([api.getSessions(), api.listSubjects(), api.listTasks({status:"done"}).catch(()=>null)])
  const names = new Map(subjects.map((s) => [s.id, s.name]))
  const now = Date.now()
  const stats = summarize(events, now)
  return { catalog:subjects, asOf:studyDay(now), ...stats, ...analyze(stats, subjects, tasks, now), names }
}

export default function HistoryPage() {
  const { token } = useAuth()
  return token ? <History key={token} /> : <EmptyState text="请先登录" />
}

function History() {
  const { data, failed, refresh } = useVisibleData(loadHistory)
  const { username } = useAuth()
  const [recent,setRecent]=useState(false)
  const [limit, setLimit] = useState(15)
  if (!data)
    return (
      <View className="sf-page">
        {failed ? (
          <AppButton ghost onClick={refresh}>
            读取失败，点击重试
          </AppButton>
        ) : (
          <EmptyState text="正在读取学习记录…" />
        )}
      </View>
    )
  if (!data.rows.length)
    return (
      <View className="sf-page">
        <EmptyState text="还没有已保存的学习记录" />
        <AppButton ghost onClick={refresh}>
          刷新记录
        </AppButton>
      </View>
    )
  const subject = (id?: number | null) =>
    id == null ? '未绑定科目' : data.names.get(id) || '科目已不可用'
  return (
    <View className="sf-page sf-study">
      <View className="pr-row">
        <PageHeader title={recent?'近期与足迹':'专注统计'} />
        <Text className="pr-action" onClick={()=>setRecent(!recent)}>{recent?'回到专注统计':'近期与足迹 ›'}</Text>
      </View>
      {recent ? <>
        <Charts data={data} />
        <Footprint data={data} />
        <Milestones data={data} />
      </> : <Prep rows={data.rows} subjects={data.catalog} today={data.asOf} owner={username} />}
      <Card>
        <View className="sf-row">
          <Text>全部历史记录</Text>
          <Text className="sf-muted">累计 {data.total} 分钟</Text>
        </View>
        {data.rows.slice(0, limit).map((r) => (
          <View key={r.id} className="study-line">
            <View className="sf-row">
              <Text className="study-title">
                {r.title || (r.taskId == null ? '独立专注' : '任务专注')}
              </Text>
              <Text>{r.duration} 分钟</Text>
            </View>
            <View className="sf-muted">
              {studyTime(r.at)} · {subject(r.subjectId)}
            </View>
          </View>
        ))}
        {limit < data.rows.length && (
          <AppButton ghost onClick={() => setLimit((n) => n + 15)}>
            显示更多
          </AppButton>
        )}
      </Card>
      <AppButton ghost onClick={refresh}>
        刷新记录
      </AppButton>
    </View>
  )
}
