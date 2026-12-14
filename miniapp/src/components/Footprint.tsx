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
  const older = data.rows.some(row => studyDay(row.at) < start / DAY)
  return <Card>
    <View className="sf-row"><Text>学习足迹</Text>
      <View className="cal-nav">
        <Text onClick={() => older && move(-1)} style={{opacity:older?1:0.3}}>‹</Text>
        {first.getUTCFullYear()} 年 {first.getUTCMonth()+1} 月
        <Text onClick={() => offset < 0 && move(1)} style={{opacity:offset<0?1:0.3}}>›</Text>
      </View>
    </View>
    <View className="cal-grid">
      {'一二三四五六日'.split('').map(w => <Text key={w}>{w}</Text>)}
      {Array.from({ length: blank + length }, (_, i) => {
        const n = i - blank + 1
        const m = totals[n] || 0
        return n < 1 ? <View key={i}/> : <View key={i} onClick={() => setPick(n)}
          style={{ background: m >= 60 ? '#805ad5' : m >= 30 ? '#cdb8f5' : m ? '#e8dcfa' : '#f7f5fb',
            color:m >= 60 ? '#fff' : '#49345f', boxShadow:n === pick ? 'inset 0 0 0 2px #805ad5' : 'none' }}>{n}</View>
      })}
    </View>
    <View className="sf-muted">{pick ? pick+' 日 · '+totals[pick]+' 分钟' : '本月累计 '+totals.reduce((a,b)=>a+b,0)+' 分钟 · 点击日期查看'}</View>
  </Card>
}
