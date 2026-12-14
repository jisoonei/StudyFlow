import { Footprint } from '../../components/Footprint'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { api } from '../../api/client'
import { studyTime, summarize } from '../../lib/study'
import { useVisibleData } from '../../lib/useVisibleData'

async function loadHistory() {
  const [events, subjects] = await Promise.all([api.getSessions(), api.listSubjects()])
  const names = new Map(subjects.map((s) => [s.id, s.name]))
  return { ...summarize(events, Date.now()), names }
}

export default function HistoryPage() {
  const { token } = useAuth()
  return token ? <History key={token} /> : <EmptyState text="请先登录" />
}

function History() {
  const { data, failed, refresh } = useVisibleData(loadHistory)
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
  const maximum = Math.max(1, ...data.days.map((d) => d.minutes))
  const subject = (id?: number | null) =>
    id == null ? '未绑定科目' : data.names.get(id) || '科目已不可用'
  return (
    <View className="sf-page sf-study">
      <PageHeader title="学习统计" subtitle="按北京时间统计，仅包含已保存的记录" />
      <Card>
        <View className="sf-row">
          <Text>近七天</Text>
          <Text className="study-link">{data.seven} 分钟</Text>
        </View>
        <View className="study-chart">
          {data.days.map((d) => (
            <View key={d.day} className="study-column">
              <Text>{d.minutes}</Text>
              <View
                className="study-bar"
                style={{ height: Taro.pxTransform(Math.round((116 * d.minutes) / maximum)) }}
              />
              <Text className="sf-muted">{d.label}</Text>
            </View>
          ))}
        </View>
        <View className="sf-row study-line">
          <Text>科目分布</Text>
          <Text className="sf-muted">近七天 · {data.days.filter(d=>d.minutes>0).length} 天有记录</Text>
        </View>
        {data.subjects.map(([id, n]) => (
          <View className="sf-row study-line" key={String(id)}>
            <Text className="study-title">{subject(id)}</Text>
            <View style={{width:'26%',marginRight:'8px',marginBottom:0}} className="study-track"><View style={{width: (100*n/data.seven)+'%'}} /></View>
            <Text>{Math.round(n*100/data.seven)}% · {n} 分钟</Text>
          </View>
        ))}
      </Card>
      <Footprint data={data} />
      <Card>
        <View className="sf-row">
          <Text>历史记录</Text>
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
