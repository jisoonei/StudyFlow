import Desk from '../desk/index'
import { openFocus } from '../../lib/openFocus'
import { Footprint } from '../../components/Footprint'
import { Charts, Milestones } from '../../components/Insights'
import { analyze } from '../../lib/analysis'
import { useEffect, useRef } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { AppButton, Card } from '../../components/ui'
import { Links } from '../hub/Links'
import { useAuth } from '../../lib/auth'
import { useVisibleData } from '../../lib/useVisibleData'
import { summarize, studyDay, studyTime } from '../../lib/study'
import { snapshot } from '../../lib/timerRecovery'
import { api, ApiError } from '../../api/client'
import deskIcon from '../../assets/tabs/assistant.png'
import chartIcon from '../../assets/tabs/chart.png'
import mascot from '../../assets/mascot.webp'

const tab = (page: string) => Taro.switchTab({ url: '/pages/' + page + '/index' })
const history = () => Taro.switchTab({ url: '/pages/history/index' })

async function loadHome() {
  const [summary, pending] = await Promise.all([
    api.getDashboardSummary().catch(err => {
      if (err instanceof ApiError && !err.stale && [404, 405].includes(err.status)) return null
      throw err
    }),
    api.listTasks({ status: 'todo' })
  ])
  if (summary) {
    return {
      stats: { today: summary.todayMinutes, week: summary.weekMinutes, streak: summary.streak },
      done: summary.doneToday, tasks: pending, profile: summary.profile, goal: summary.goal?.dailyMinutes
    }
  }
  // Offline preview or a server without the projection endpoint.
  const [events, tasks, profile, goal] = await Promise.all([
    api.getSessions(),
    api.listTasks({ status: 'done' }),
    api.getProfile(),
    api.getGoal()
  ])
  const now = Date.now()
  const done = tasks.filter(t=>t.status==='done' && t.completedAt && t.completedAt<=now && studyDay(t.completedAt)===studyDay(now)).length
  return { stats: summarize(events, now), done, tasks: pending, profile, goal: goal?.dailyMinutes }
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

async function loadOverview(){
  const [events,subjects,tasks]=await Promise.all([api.getSessions(),api.collectionCatalog(),api.listTasks({status:'done'}).catch(()=>null)])
  const now=Date.now(),stats=summarize(events,now)
  return {...stats,...analyze(stats,subjects,tasks,now),events,catalog:subjects}
}
function Home({ username }: { username: string }) {
  const { data, failed, refresh } = useVisibleData(loadHome)
  const {data:overview}=useVisibleData(loadOverview)
  const current = snapshot(username)
  const minutes = data?.stats.today ?? 0
  const goal = data?.goal || 0
  return (
    <View className="sf-page sf-study">
      <View className="sf-row home-top">
        <View className="identity">
          <View className="kicker">{studyTime(Date.now()).slice(5,10)}</View>
          <View className="hello">{data?.profile?.name || username}，你好！</View>
          <Text className="sf-muted">{data?.profile?.signature || '今天也按自己的节奏来'}</Text>
        </View>
        <Image src={mascot} className="home-pal" mode="aspectFit"/>
      </View>
      <View className="quick-line">
        <View onClick={()=>tab('assistant')}><Image src={deskIcon}/>学习搭子</View>
        <View onClick={history}><Image src={chartIcon}/>统计与历史 ›</View>
      </View>
      {data?<View className="metrics" onClick={history}>
        {['今日学习','本周学习','连续打卡','今日完成'].map((name,i)=><View className={'metric m'+i} key={name}>
          <Text>{name}</Text>
          <View><Text className="figure">{[minutes,data.stats.week,data.stats.streak,data.done][i]}</Text> {['分钟','分钟','天','项'][i]}</View>
        </View>)}
      </View>:failed?<AppButton onClick={refresh}>读取失败，点击重试</AppButton>:<View className="sf-muted">正在读取学习记录…</View>}
      <Links tasks={data?.tasks}/>
      <Card>
        {goal>0?<><View className="sf-row"><Text>每日目标 {goal} 分钟</Text><Text className="study-link">{minutes>=goal?'已达成':'还差 '+(goal-minutes)+' 分钟'}</Text></View>
        <View className="study-track"><View style={{width:Math.min(100,100*minutes/goal)+'%'}}/></View></>:data?<View className="study-link" onClick={()=>tab('profile')}>设置每日目标 ›</View>:null}
        {current && (
          <View className="study-line">
            {current.timer.resumedAt === null ? '计时已暂停' : '有未结束的计时'} · 尚未计入统计
          </View>
        )}
        <AppButton onClick={() => current?openFocus(username):tab('plans')}>{current ? '返回专注' : '开始专注'}</AppButton>
      </Card>
      <Card>
        <View className="sf-row">
          <Text>我的待办</Text>
          <Text className="study-link" onClick={() => tab('plans')}>
            查看全部待办 ›
          </Text>
        </View>
        {data &&
          (data.tasks.length ? (
            data.tasks.slice(0, 3).map((t) => (
              <View key={t.id} className="sf-row study-line" onClick={() => openFocus(username,t.id)}>
                <Text className="study-title">{t.title}</Text>
                <Text className="sf-muted">{t.timerMode==='up'?'正向计时':t.plannedMinutes+' 分钟'} · 开始</Text>
              </View>
            ))
          ) : (
            <View className="study-line sf-muted">还没有待办，可以去专注页添加。</View>
          ))}
      </Card>
      {overview&&<Desk events={overview.events} subjects={overview.catalog}/>}
      {overview&&<><Footprint data={overview}/><Charts data={overview}/><Milestones data={overview}/></>}
    </View>
  )
}
