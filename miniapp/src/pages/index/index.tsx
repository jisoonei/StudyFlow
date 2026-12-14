import { useEffect, useRef } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { AppButton, Card, PageHeader } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { useVisibleData } from '../../lib/useVisibleData'
import { summarize } from '../../lib/study'
import { snapshot } from '../../lib/timerRecovery'
import { api } from '../../api/client'
import mascot from '../../assets/mascot.webp'

const tab = (page: string) => Taro.switchTab({ url: '/pages/' + page + '/index' })
const history = () => Taro.navigateTo({ url: '/pages/history/index' })

async function loadHome() {
  const [events, tasks, profile, goal] = await Promise.all([
    api.getSessions(),
    api.listTasks({ status: 'todo' }),
    api.getProfile(),
    api.getGoal()
  ])
  return { stats: summarize(events, Date.now()), tasks, profile, goal: goal?.dailyMinutes }
}

export default function IndexPage() {
  const { username, token, ready } = useAuth()
  const initial = useRef(true)
  useEffect(() => {
    if (!ready || !initial.current) return
    initial.current = false
    if (!token) Taro.navigateTo({ url: '/pages/login/index' })
  }, [ready, token])
  if (!ready) return <View className="sf-empty">正在载入…</View>
  if (!token)
    return (
      <View className="sf-page">
        <AppButton onClick={() => Taro.navigateTo({ url: '/pages/login/index' })}>去登录</AppButton>
      </View>
    )
  return <Home key={token} username={username} />
}

function Home({ username }: { username: string }) {
  const { data, failed, refresh } = useVisibleData(loadHome)
  const current = snapshot(username)
  const minutes = data?.stats.today ?? 0
  const goal = data?.goal || 0
  return (
    <View className="sf-page sf-study">
      <View className="sf-row">
        <PageHeader
          title={'你好，' + (data?.profile?.name || username)}
          subtitle="今天也按自己的节奏来"
        />
        <Image src={mascot} mode="aspectFit" className="study-mascot" />
      </View>
      <Card>
        {data ? (
          <>
            <View className="sf-row">
              <Text>今日学习</Text>
              <Text className="study-link" onClick={history}>
                统计与历史 ›
              </Text>
            </View>
            <View className="study-amount">
              {minutes}
              <Text> 分钟</Text>
            </View>
            {goal > 0 ? (
              <>
                <View className="study-track">
                  <View style={{ width: Math.min(100, (100 * minutes) / goal) + '%' }} />
                </View>
                <View className="sf-muted">
                  每日目标 {goal} 分钟 ·{' '}
                  {minutes >= goal ? '已达成' : '还差 ' + (goal - minutes) + ' 分钟'}
                </View>
              </>
            ) : (
              <View className="study-link" onClick={() => tab('profile')}>
                设置每日目标 ›
              </View>
            )}
            <View className="sf-row study-line">
              <Text>本周 {data.stats.week} 分钟</Text>
              <Text>连续 {data.stats.streak} 天</Text>
            </View>
          </>
        ) : failed ? (
          <AppButton ghost onClick={refresh}>
            读取失败，点击重试
          </AppButton>
        ) : (
          <Text className="sf-muted">正在读取学习记录…</Text>
        )}
        {current && (
          <View className="study-line">
            {current.timer.resumedAt === null ? '计时已暂停' : '有未结束的计时'} · 尚未计入统计
          </View>
        )}
        <AppButton onClick={() => tab('focus')}>{current ? '返回专注' : '开始专注'}</AppButton>
      </Card>
      <Card>
        <View className="sf-row">
          <Text>我的待办</Text>
          <Text className="study-link" onClick={() => tab('plans')}>
            查看学习计划 ›
          </Text>
        </View>
        {data &&
          (data.tasks.length ? (
            data.tasks.slice(0, 3).map((t) => (
              <View key={t.id} className="sf-row study-line" onClick={() => tab('plans')}>
                <Text className="study-title">{t.title}</Text>
                <Text className="sf-muted">{t.plannedMinutes} 分钟</Text>
              </View>
            ))
          ) : (
            <View className="study-line sf-muted">还没有待办，可以去计划页添加。</View>
          ))}
      </Card>
    </View>
  )
}
