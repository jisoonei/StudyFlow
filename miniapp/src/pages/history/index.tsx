import { itemNames } from '../../lib/focusItems'
import {iso} from "../../lib/prep"
import Prep, {type Period} from '../../components/Prep'
import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { api } from '../../api/client'
import { studyDay, studyTime, summarize } from '../../lib/study'
import { useVisibleData } from '../../lib/useVisibleData'

async function loadHistory() {
  const [events, subjects, tasks] = await Promise.all([api.getSessions(), api.listSubjects(),api.listTasks()])

  const now = Date.now()
  const stats = summarize(events, now)
  return { resolve:itemNames(subjects,tasks),tasks,catalog:subjects, asOf:studyDay(now), ...stats }
}

export default function HistoryPage() {
  const { token } = useAuth()
  return token ? <History key={token} /> : <EmptyState text="请先登录" />
}

function History() {
  const { data, failed, refresh } = useVisibleData(loadHistory)
  const { username } = useAuth()
  const [period,setPeriod]=useState<Period>()
  const [all,setAll]=useState(false)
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
  const selected=period&&!all?data.rows.filter(r=>studyDay(r.at)>=period.from&&studyDay(r.at)<=period.to):data.rows
  const dates=Array.from(new Set(selected.map(r=>studyDay(r.at))))
  const shown=new Set(dates.slice(0,limit))
  const visible=selected.filter(r=>shown.has(studyDay(r.at)))
  return (
    <View className="sf-page sf-study">
      <View className="pr-row">
        <PageHeader title={recent?'专注明细':'专注统计'} />
        <Text className="pr-action" onClick={()=>{setLimit(3);setAll(false);setRecent(!recent)}}>{recent?'专注统计 ›':'专注明细 ›'}</Text>
      </View>
      {!recent?<Prep period={period} onPeriod={setPeriod} tasks={data.tasks} rows={data.rows} subjects={data.catalog} today={data.asOf} owner={username} />:<Card>
        <View className="sf-row">
          <Text>{!period||all?'全部':iso(period.from)+(period.from===period.to?'':' 至 '+iso(period.to))}</Text>
          <Text className="pr-action" onClick={()=>{setLimit(3);setAll(!all)}}>{all?'所选区间':'全部'}</Text>
        </View>
        <View className="sf-muted">{selected.length} 条 · {selected.reduce((n,r)=>n+r.duration,0)} 分钟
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
              {studyTime(r.at)}{r.title&&r.title!==data.resolve(r)?' · '+r.title:''}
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
