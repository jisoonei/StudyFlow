import { useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Picker, Image } from '@tarojs/components'
import { Card } from './ui'
import { change, bounds, duration, iso, Mode, parseDay, report } from '../lib/prep'
import { studyDay, studyTime, summarize } from '../lib/study'
import type { Subject } from '../api/types'
import otter from '../assets/reach.webp'
import './prep.scss'

type Props={rows:ReturnType<typeof summarize>['rows'];subjects:Subject[];owner:string;today:number}
const modes:Mode[]=['累计','日','周','月','自定义']
const md=(d:number)=>iso(d).slice(5).replace('-','/')
const span=(a:number,b:number)=>a===b?iso(a):iso(a)+' 至 '+iso(b)
export default function Prep({rows,subjects,owner,today}:Props){
  const first=studyDay(rows[rows.length-1].at)
  const key='sf_prep_start:v1:'+encodeURIComponent(owner)
  const [saved,save]=useState<number|null>(()=>{
    try{const d=owner?parseDay(Taro.getStorageSync(key)):null;return d!==null&&d<=today?d:null}
    catch{return null}
  })
  const [mode,setMode]=useState<Mode>('累计')
  const [anchor,move]=useState(today)
  const [custom,range]=useState([saved??first,today])
  const [details,explain]=useState(false)
  const {from,to}=bounds(mode,anchor,mode==='自定义'?custom[0]:saved??first,custom[1],today)
  const data=useMemo(()=>report(rows,subjects,from,to),[rows,subjects,from,to])
  const comparison=useMemo(()=>mode==='累计'?change(rows,subjects,from,today):null,[rows,subjects,mode,from,today])
  function remember(d:number|null){
    save(d)
    try{
      if(!owner)throw Error()
      if(d===null)Taro.removeStorageSync(key)
      else Taro.setStorageSync(key,iso(d))
    }catch{Taro.showToast({title:'仅本次查看有效',icon:'none'})}
  }
  function datePicker(d:number,min:number,max:number,set:(d:number)=>void,label:string){
    return <Picker mode="date" start={iso(min)} end={iso(max)} value={iso(d)} onChange={e=>{
      const value=parseDay(e.detail.value)
      if(value!==null&&value>=min&&value<=max)set(value)
    }}><View className="pr-date">{label}⌄</View></Picker>
  }
  const min=Math.min(first,saved??first)
  return <>
    <View className="pr-modes">{modes.map(m=><View key={m} className={'pr-mode'+(mode===m?' current':'')}
      onClick={()=>{setMode(m);move(today)}}>{m}</View>)}</View>
    <View className="pr-hero">
      {mode==='累计'?<View className="pr-row">
        {datePicker(from,0,today,remember,'自 '+iso(from)+' 起 ')}
        {saved!==null&&<Text className="pr-action" onClick={()=>remember(null)}>恢复默认</Text>}
      </View>:mode==='自定义'?<View className="pr-row">
        {datePicker(from,0,to,d=>range([d,to]),iso(from)+' ')}<Text>至</Text>
        {datePicker(to,from,today,d=>range([from,d]),iso(to)+' ')}
      </View>:<View className="pr-row">
        <Text className="pr-arrow" style={{opacity:from>min?1:0.3}} onClick={()=>from>min&&move(from-1)}>‹</Text>
        {datePicker(anchor,Math.min(min,anchor),today,move,span(from,to)+' ')}
        <Text className="pr-arrow" style={{opacity:to<today?1:0.3}} onClick={()=>to<today&&move(to+1)}>›</Text>
      </View>}
      <View className="pr-main">
        <View className="pr-caption">{mode==='累计'?'累计专注':'区间专注'} · {data.count} 次</View>
        <View className="pr-sum"><Text className="pr-big">{Math.floor(data.total/60)}</Text> 小时 <Text className="pr-big">{data.total%60}</Text> 分</View>
        <Image className="pr-otter" src={otter} mode="aspectFit"/>
      </View>
      <View className="pr-grid">
        <View className="pr-metric"><View className="pr-number">{data.active} / {data.days} 天</View>专注天数</View>
        <View className="pr-metric"><View className="pr-number">{duration(data.avg)}</View>自然日均</View>
        <View className="pr-metric"><View className="pr-number">{data.active?duration(data.activeAvg):'—'}</View>专注日均</View>
      </View>
      <View className="pr-foot" onClick={()=>explain(!details)}>
        <Text>{mode==='累计'?'点击日期修改统计起点':data.delta===null?'按北京时间统计':('比前 '+data.days+' 天'+(data.delta===0?'持平':(data.delta>0?'多':'少')+duration(Math.abs(data.delta))))}</Text>
        <Text>{details?'收起':'统计说明'}</Text>
      </View>
      {details&&<View className="pr-sub">只算已保存的学习记录，按北京时间归日，不再加待办预计时长。自然日均含休息日，专注日均只算有记录的天数。今天尚未结束。统计起点默认取首条记录，修改只保存在本机当前账号。</View>}
    </View>
    {data.total?<Report comparison={comparison} key={mode+from+':'+to} data={data}/>:<Card>这段时间暂无记录，试试换个日期。</Card>}
  </>
}

function Report({data,comparison}:{comparison:string|null;data:ReturnType<typeof report>}){
  const {bins,hours,groups,total,selected}=data
  const [index,setIndex]=useState(bins.length-1)
  const [hour,setHour]=useState(hours.indexOf(Math.max(...hours)))
  const [filter,select]=useState<number|null|undefined>(undefined)
  const [limit,more]=useState(10)
  const [expand,toggle]=useState(false)
  const bin=bins[index]
  const max=Math.max(...bins.map(b=>b.minutes))
  const visible=filter===undefined?selected:selected.filter(r=>(r.subjectId??null)===filter)
  const group=groups.find(g=>g.id===filter)
  const pct=(n:number)=>(100*n/total).toFixed(1)+'%'
  return <>
    {bins.length>1&&<Card>
      <View className="pr-row"><Text className="pr-title">专注趋势</Text><Text className="pr-sub">{data.days<=31?'按天':data.days<=105?'每 7 天':data.days<=730?'按月':'分阶段'} · 点柱查看</Text></View>
      <View className="pr-label">{bin.from===bin.to?iso(bin.from):md(bin.from)+' – '+md(bin.to)}　{duration(bin.minutes)}</View>
      <View className="pr-plot">{bins.map((b,i)=><View key={b.from} onClick={()=>setIndex(i)} className="pr-hit">
        <View className={'pr-bar'+(i===index?' picked':'')} style={{height:b.minutes?Math.max(4,100*b.minutes/max)+'%':'2%'}}/>
      </View>)}</View>
      <View className="pr-row pr-sub"><Text>{iso(bins[0].from)}</Text><Text>{iso(bins[bins.length-1].to)}</Text></View>
      {comparison&&<View className="pr-note">{comparison}<View className="pr-sub">截至昨天 · {md(bins[bins.length-1].to-7)} 至 {md(bins[bins.length-1].to-1)}</View></View>}
    </Card>}
    <Card>
      <View className="pr-row"><Text className="pr-title">时间分布</Text><Text className="pr-sub">点科目查记录</Text></View>
      <View className="pr-stack">{groups.map(g=><View key={String(g.id)} style={{width:100*g.minutes/total+'%',backgroundColor:g.color}}/>)}</View>
      {groups.map(g=><View key={String(g.id)} className={'pr-subject'+(g===group?' chosen':'')} onClick={()=>{
        select(g===group?undefined:g.id);more(10);toggle(g!==group)
      }}>
        <View className="pr-dot" style={{backgroundColor:g.color}}/>
        <Text className="pr-name">{g.name}</Text><Text>{duration(g.minutes)}</Text><Text className="pr-share">{pct(g.minutes)}</Text>
      </View>)}
      <View className="pr-action pr-more" onClick={()=>toggle(!expand)}>{expand?'收起':'查看'}{group?.name??'全部'}记录 · {visible.length} 条</View>
      {expand&&visible.slice(0,limit).map(row=><View key={row.id} className="study-line">
        <View>{row.title||row.notes||'专注记录'}</View><View className="pr-sub">{studyTime(row.at)} · {duration(row.duration)}</View>
      </View>)}
      {expand&&visible.length>limit&&<View className="pr-action" onClick={()=>more(limit+10)}>再看 10 条</View>}
    </Card>
    <Card>
      <View className="pr-row"><Text className="pr-title">专注时段</Text><Text className="pr-sub">按记录时间归类</Text></View>
      <View className="pr-label">{hour} 时记录 · {duration(hours[hour])}</View>
      <View className="pr-plot">{hours.map((n,i)=><View key={i} className="pr-hit" onClick={()=>setHour(i)}>
        <View className={'pr-bar'+(i===hour?' picked':'')} style={{height:n?Math.max(4,n/Math.max(...hours)*100)+'%':'2%'}}/>
      </View>)}</View>
      <View className="pr-row pr-sub">{[0,6,12,18,23].map(h=><Text key={h}>{h} 时</Text>)}</View>
      <View className="pr-sub">跨小时的专注按记录所在小时整笔计入。</View>
    </Card>
  </>
}
