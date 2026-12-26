import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import { Card } from './ui'
import { summarize } from '../lib/study'
import { analyze } from '../lib/analysis'
import { achievementProgressLabel, selectAchievementHighlights } from '../lib/achievements'
import './insights.scss'

type Dashboard = ReturnType<typeof summarize> & ReturnType<typeof analyze>
export function Charts({data}:{data:Dashboard}) {
  const [day,pick] = useState(6)
  const {days}=data
  const peak = Math.max(1,...days.map(d=>d.minutes))
  const heights = days.map(d => 160*d.minutes/peak)
  return <>
    <Card>
      <View className="sf-row"><Text className="ins-title">学习趋势</Text><Text className="sf-muted">近 7 天 · {data.seven} 分钟</Text></View>
      <View className="ins-value">{days[day].label}　{days[day].minutes} 分钟</View>
      <View className="ins-plot">
        {days.map((d,i)=>{
          const dy = heights[i]-heights[i+1]
          return <View key={d.day} className="ins-day" onClick={()=>pick(i)}>
            <View className={'ins-point'+(i===day?' chosen':'')} style={{bottom:heights[i]/2+'%'}}>
              {i<6&&<View className="ins-join" style={{width:Math.hypot(88,dy)/88*100+'%',transform:'rotate('+Math.atan2(dy,88)+'rad)'}}/>}
              <View className="ins-dot"/>
            </View>
            <Text className="ins-axis">{d.label}</Text>
          </View>
        })}
      </View>
    </Card>
  </>
}
export function Milestones({data}:{data:Dashboard}) {
  const [expanded,expand] = useState(false)
  const items = expanded ? data.badges : selectAchievementHighlights(data.badges)
  return <Card>
    <View className="sf-row"><Text className="ins-title">成长里程碑</Text>
      <Text className="study-link" onClick={()=>expand(!expanded)}>{expanded?'收起':'全部成就 ›'}</Text>
    </View>
    {data.partial&&<View className="sf-muted">任务读取失败，刷新后可查看任务成就</View>}
    {items.map(b=><View key={b.id} className="study-line">
      <View className="sf-row"><Text>{b.name}</Text><Text className="study-link">{achievementProgressLabel(b)}</Text></View>
      <View className="sf-muted">{b.description}</View>
      <View className="ins-track"><View className="ins-fill" style={{width:b.progress*100+'%'}}/></View>
    </View>)}
  </Card>
}
