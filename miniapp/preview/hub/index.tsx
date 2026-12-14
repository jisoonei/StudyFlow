import { useState } from 'react'
import { View, Text, Input, Image } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { api } from '../../api/client'
import { summarize, studyDay, studyTime } from '../../lib/study'
import { useVisibleData } from '../../lib/useVisibleData'
import { Card, PageHeader, AppButton } from '../../components/ui'
import offer from './offer.webp'
import stamp from './stamp.webp'
import { Schedule } from './schedule'

async function read() {
  const [events,tasks] = await Promise.all([api.getSessions(),api.listTasks({status:'todo'})])
  return {stats:summarize(events,Date.now()),tasks}
}
type Data = Awaited<ReturnType<typeof read>>
function Desk({stats}:Data) {
  const [selected,setSelected]=useState(0)
  const key='sf_preview_v1_receipt_'+studyDay(Date.now())
  const [claimed,setClaimed]=useState(Boolean(Taro.getStorageSync(key)))
  const book=stats.rows[selected] || stats.rows[0]
  const claim=()=>{
    if(claimed) return
    try { Taro.setStorageSync(key,'claimed'); setClaimed(true) }
    catch { Taro.showToast({title:'未保存，请重试',icon:'none'}) }
  }
  return <>
    <PageHeader title="学习小窝" subtitle="每段专注，都在书架上留下了一本书" />
    <View className="nest">
      <View className="shelf">{stats.rows.slice(0,6).map((r,i)=>
        <View key={r.id} className="volume" style={{height:Taro.pxTransform(130+20*(i%3)),background:['#cdb8f5','#ffd6e4','#e9e7f3','#ffe08a'][i%4],transform:book.id===r.id?'translateY(-8px)':'none'}} onClick={()=>setSelected(i)}>
          {r.duration}′
        </View>)}</View>
      <Image className="friend" src={offer} mode="aspectFit"/>
    </View>
    {book?<Card>
      <View className="sf-row"><Text className="study-title">{book.title || book.notes || '独立专注'}</Text><Text>{book.duration} 分钟</Text></View>
      <View className="sf-muted">{studyTime(book.at)} · 北京时间</View>
      <View className="study-line">{book.duration>=20?'这段专注很扎实。合上书，试着说出一个记住的要点吧。':'这一小段也算数，休息一下再出发吧。'}</View>
      <AppButton ghost onClick={()=>setSelected((selected+1)%Math.min(6,stats.rows.length))}>帮我挑一本书</AppButton>
    </Card>:<Card>完成一次专注，收下第一本书。</Card>}
    <Card><View className="sf-row"><Text>今日学习小票 · {stats.today} 分钟</Text>
      {claimed?<Image src={stamp} className="seal" mode="aspectFit"/>:<Text className="study-link" onClick={claim}>领取爪印 ›</Text>}
    </View></Card>
  </>
}
function Assistant({stats,tasks}:Data) {
  const [query,setQuery]=useState('')
  const [reply,setReply]=useState('')
  function ask(value:string) {
    const q=value.trim()
    if(!q) return
    setQuery('')
    if(/鼓励|累|学不动/.test(q))return setReply('先歇一会儿也可以。等你准备好了，读一小段就好。')
    if(/今天学|复盘|学了多久/.test(q))return setReply('今天已保存 '+stats.today+' 分钟，近七天共 '+stats.seven+' 分钟。进行中的计时不计入。')
    if(/推荐|安排|挑一|有\s*\d+\s*分钟/.test(q)){
      const match=q.match(/(\d+)\s*分钟/)
      const available=match?Number(match[1]):null
      const choices=tasks.filter(t=>t.plannedMinutes>0 && (available===null||t.plannedMinutes<=available))
      choices.sort((a,b)=>available===null?a.plannedMinutes-b.plannedMinutes:b.plannedMinutes-a.plannedMinutes)
      const t=choices[0]
      return setReply(t?'可以先做「'+t.title+'」，预计 '+t.plannedMinutes+' 分钟。去计划页选择它就能开始。':'没有合适的待办，可以先从一次短专注开始。')
    }
    setReply('本地助手可以复盘、挑选待办和鼓励你。试试“我有 15 分钟，做什么好？”')
  }
  return <>
    <PageHeader title="学习助手" subtitle="本地陪伴中 · 未接入大模型"/>
    <Image src={offer} className="chat-friend" mode="aspectFit"/>
    <View className="greeting">今天，想学点什么？</View>
    <View className="sf-row">{['帮我挑一项','今日复盘','鼓励我'].map(q=><Text className="ask-chip" key={q} onClick={()=>ask(q)}>{q}</Text>)}</View>
    {reply?<Card>{reply}</Card>:null}
    <Card><Input className="sf-input" value={query} placeholder="我有 15 分钟，做什么好？" onInput={e=>setQuery(e.detail.value)} onConfirm={e=>ask(e.detail.value)}/>
      <AppButton onClick={()=>ask(query)}>发送</AppButton></Card>
    <AppButton ghost onClick={()=>Taro.switchTab({url:'/pages/plans/index'})}>查看学习计划</AppButton>
  </>
}
export default function Hub(){
  const mode=useRouter().params.mode
  const {data,failed,refresh}=useVisibleData(read)
  return <View className="sf-page sf-study">
    {mode==='date'||mode==='bell'?<Schedule countdown={mode==='date'}/>:!data?
      <AppButton ghost onClick={refresh}>{failed?'读取失败，重试':'读取中…'}</AppButton>:
      mode==='desk'?<Desk {...data}/>:<Assistant {...data}/>}
  </View>
}
