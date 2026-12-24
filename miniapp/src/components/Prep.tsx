import {identity,shortTime,totals} from '../lib/focusItems'
import { useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Picker } from '@tarojs/components'
import { Card } from './ui'
import { bounds, duration, iso, Mode, parseDay, report } from '../lib/prep'
import { studyDay, studyTime, summarize } from '../lib/study'
import type { Subject } from '../api/types'

import './prep.scss'

type Props={tasks:{id:number;title:string}[];rows:ReturnType<typeof summarize>['rows'];subjects:Subject[];owner:string;today:number}
const modes:Mode[]=['累计','日','周','月','自定义']
const md=(d:number)=>iso(d).slice(5).replace('-','/')
const span=(a:number,b:number)=>a===b?iso(a):iso(a)+' 至 '+iso(b)
export default function Prep({tasks,rows,subjects,owner,today}:Props){
  const first=studyDay(rows[rows.length-1].at)
  const key='sf_prep_start:v1:'+encodeURIComponent(owner)
  const [saved,save]=useState<number|null>(()=>{
    try{const d=owner?parseDay(Taro.getStorageSync(key)):null;return d!==null&&d<=today?d:null}
    catch{return null}
  })
  const [mode,setMode]=useState<Mode>('月')
  const [anchor,move]=useState(today)
  const [custom,range]=useState([saved??first,today])
  const all=totals(rows,today)
  const {from,to}=bounds(mode,anchor,mode==='自定义'?custom[0]:saved??first,custom[1],today)
  const data=useMemo(()=>report(rows,subjects,from,to,tasks),[rows,subjects,from,to,tasks])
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
  const min=0
  return <>
    <View className="pr-modes">{modes.map(m=><View key={m} className={'pr-mode'+(mode===m?' current':'')}
      onClick={()=>{setMode(m);move(today)}}>{m}</View>)}</View>
    <View className="it-period">
      {mode==='累计'?<View className="pr-row">
        {datePicker(from,0,today,remember,'自 '+iso(from)+' 起 ')}
        {saved!==null&&<Text className="pr-action" onClick={()=>remember(null)}>恢复默认</Text>}
      </View>:mode==='自定义'?<View className="pr-row">
        {datePicker(from,0,to,d=>range([d,to]),iso(from)+' ')}<Text>至</Text>
        {datePicker(to,from,today,d=>range([from,d]),iso(to)+' ')}
      </View>:<View className="pr-row">
        <View className="pr-arrow" style={{opacity:from>min?1:0.3}} onClick={()=>from>min&&move(from-1)}>‹</View>
        {datePicker(anchor,Math.min(min,anchor),today,move,mode==='月'?iso(from).slice(0,7):mode==='周'?md(from)+' – '+md(to):iso(from))}
        <View className="pr-arrow" style={{opacity:to<today?1:0.3}} onClick={()=>to<today&&move(to+1)}>›</View>
      </View>}
    </View>
    <Card>
      <View className="it-metrics">
        <View>专注时长<View>{shortTime(data.total)}</View></View>
        <View>专注次数<View>{data.count}次</View></View>
        <View>日均时长<View>{shortTime(data.avg)}</View></View>
      </View>
      <Report key={mode+from+':'+to} data={data} />
    </Card>
    {data.total>0&&<Trends key={mode+from+':'+to} data={data}/>}
    <Card><View className="it-metrics it-all">
      <View>今日专注<View>{shortTime(all.minutes)}</View>{all.count} 次 · 最长 {shortTime(all.longest)}</View>
      <View>累计专注<View>{shortTime(all.total)}</View>{rows.length} 次 · 日均 {shortTime(all.avg)}</View>
    </View></Card>
  </>
}

type Data={data:ReturnType<typeof report>}
function Report({data:{groups,total,selected}}:Data){
  const [filter,pick]=useState('')
  const [limit,setLimit]=useState(10)
  const [open,setOpen]=useState(false)
  const rows=filter?selected.filter(r=>identity(r)===filter):selected
  const stops=groups.map(g=>{
    const a=360*g.start/total,b=360*g.end/total,gap=groups.length===1?0:Math.min(.7,(b-a)*.05)
    return 'white '+a+'deg,'+g.color+' '+(a+gap)+'deg '+(b-gap)+'deg,white '+b+'deg'
  })
  return <>
    <View className="pr-row">
      <Text className="pr-title">专注时长分布</Text>
      {open&&<Text className="pr-action" onClick={()=>{setOpen(false);pick('');setLimit(10)}}>收起</Text>}
    </View>
    {total>0?<View className="it-body">
      <View className="it-pie" style={{backgroundImage:'conic-gradient(from -21.6deg,'+stops.join(',')+')'}}/>
      <View className="it-list">{groups.map(g=>
        <View key={g.id} className={'it-entry'+(filter===g.id?' chosen':'')} onClick={()=>{
          pick(g.id===filter?'':g.id);setOpen(g.id!==filter);setLimit(10)
        }}>
          <View className="pr-dot" style={{backgroundColor:g.color}}/>
          <View className="pr-name">{g.name}<View className="pr-sub">{shortTime(g.minutes)}</View></View>
          <Text>{(100*g.minutes/total).toFixed(1)}%</Text>
        </View>)}</View>
    </View>:<View className="pr-label">暂无记录</View>}
    {open&&<View>
      <View className="pr-label">{groups.find(g=>g.id===filter)?.name} {rows.length} 次</View>
      {rows.slice(0,limit).map(r=><View className="pr-row pr-sub" key={r.id}><Text>{studyTime(r.at)}</Text><Text>{shortTime(r.duration)}</Text></View>)}
      {rows.length>limit&&<View className="pr-action pr-more" onClick={()=>setLimit(limit+20)}>更多记录</View>}
    </View>}
  </>
}

function Trends({data:{hours,bins}}:Data){
  const [hourly,setHourly]=useState(bins.length===1)
  const [idx,setIdx]=useState<number|null>(null)
  const values=hourly?hours:bins.map(b=>b.minutes)
  const max=Math.max(1,...values)
  const index=idx??values.indexOf(Math.max(...values))
  const label=(i:number)=>hourly?i+'时':bins[i].from===bins[i].to?md(bins[i].from):md(bins[i].from)+'–'+md(bins[i].to)
  const step=100/values.length
  return <Card>
    <View className="pr-row"><Text className="pr-title">专注趋势</Text>
      <View className="it-tabs">{[false,true].map(h=><Text key={String(h)} className={h===hourly?'chosen':''}
        onClick={()=>{setIdx(null);setHourly(h)}}>{h?'按小时':bins.some(b=>b.from!==b.to)?'按区间':'按天'}</Text>)}</View>
    </View>
    <View className="pr-label">{label(index)} · {duration(values[index])}</View>
    <View className="pr-plot it-plot">
      {values.map((n,i)=><View key={i} className="pr-hit" onClick={()=>setIdx(i)}>
        {hourly||values.length===1?<View className={'pr-bar'+(i===index?' picked':'')} style={{height:n*100/max+'%'}}/>:
        <View className="it-line" style={{bottom:100*n/max+'%'}}>
          {i<values.length-1&&<View style={{width:Math.hypot(600*step/100,180*(n-values[i+1])/max)/7.5+'vw',
            transform:'rotate('+Math.atan2(180*(n-values[i+1])/max,600*step/100)+'rad)'}}/>}
          {i===index&&<View className="it-pin"/>}
        </View>}
      </View>)}
    </View>
    <View className="pr-row pr-sub"><Text>{label(0)}</Text><Text>{label(values.length-1)}</Text></View>
  </Card>
}
