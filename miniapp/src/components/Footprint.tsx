import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import { Card } from './ui'
import { studyDay, summarize } from '../lib/study'

const DAY = 86400000
export function Footprint({ data }: { data: ReturnType<typeof summarize> }) {
  const [offset, setOffset] = useState(0)
  const [pick, setPick] = useState(0)
  const now = new Date(studyDay(Date.now()) * DAY)
  const month = now.getUTCMonth() + offset
  const start = Date.UTC(now.getUTCFullYear(), month, 1)
  const first = new Date(start)
  const length = new Date(Date.UTC(now.getUTCFullYear(), month + 1, 0)).getUTCDate()
  const blank = (first.getUTCDay() + 6) % 7
  const totals = Array<number>(length + 1).fill(0)
  data.rows.forEach(row => {
    const day = studyDay(row.at) - start / DAY + 1
    if (day >= 1 && day <= length) totals[day] += row.duration
  })
  const move = (n: number) => { setOffset(offset + n); setPick(0) }
  const older = offset > -2
  return <Card>
    <View className="sf-row"><Text>学习足迹</Text>
      <View className="cal-nav">
        <Text className="sf-date-step" onClick={() => older && move(-1)} style={{display:"inline-block",textAlign:"center",width:"72rpx",lineHeight:"80rpx",opacity:older?1:0.3}}>‹</Text>
        {first.getUTCFullYear()} 年 {first.getUTCMonth()+1} 月
        <Text className="sf-date-step" onClick={() => offset < 0 && move(1)} style={{display:"inline-block",textAlign:"center",width:"72rpx",lineHeight:"80rpx",opacity:offset<0?1:0.3}}>›</Text>
      </View>
    </View>
    <View className="cal-grid">
      {'一二三四五六日'.split('').map(w => <Text key={w}>{w}</Text>)}
      {Array.from({ length: blank + length }, (_, i) => {
        const n = i - blank + 1
        const m = totals[n] || 0
        const future = start / DAY + n - 1 > studyDay(Date.now())
        return n < 1 ? <View key={i}/> : <View key={i} onClick={() => !future && setPick(n === pick ? 0 : n)}
          style={{ background: future ? 'transparent' : m >= 120 ? '#613896' : m >= 60 ? '#7951b6' : m >= 30 ? '#cfb8f5' : m ? '#ecdefc' : '#f7f5fb',
            color:future ? '#bfb9c9' : m >= 60 ? '#fff' : '#49345f', boxShadow:n === pick ? 'inset 0 0 0 2px #805ad5' : 'none' }}>{n}</View>
      })}
    </View>
    <View className="sf-muted">{pick ? pick+' 日 · '+totals[pick]+' 分钟' : '当月累计 '+totals.reduce((a,b)=>a+b,0)+' 分钟 · 点击日期查看'}</View>
  </Card>
}
