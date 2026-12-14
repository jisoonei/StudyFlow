import { useRef, useState } from 'react'
import { View, Text, Image, Input, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../../api/client'
import { useAuth } from '../../lib/auth'
import { summarize } from '../../lib/study'
import pal from '../../assets/offer.webp'
import './style.scss'

type Message = { mine?:boolean; text:string; link?:'plans'|'history' }
export default function Assistant(){
  const {token}=useAuth()
  return token?<Chat key={token}/>:<View className="sf-empty">请先登录后使用学习搭子</View>
}
function Chat(){
  const [messages,set]=useState<Message[]>([])
  const [draft,write]=useState('')
  const [busy,wait]=useState(false)
  const version=useRef(0)
  const lock=useRef(false)
  const reset=()=>{version.current++;lock.current=false;set([]);write('');wait(false)}
  async function ask(value:string){
    const q=value.trim()
    if(!q||lock.current)return
    lock.current=true
    const id=++version.current
    const turns=[...messages.slice(-18),{mine:true,text:q}]
    set(turns);write('');wait(true)
    let reply:Message={text:'我可以帮你挑待办、复盘学习记录，或给你打打气。试试“我有 15 分钟，学什么好？”'}
    try {
      if(/鼓励|学不动|加油|好累/.test(q)){
        reply={text:'先歇一会儿吧。回来时，只读一小段或做一道题，再决定要不要继续。'}
      }else if(/复盘|总结|学了多久|今天学了/.test(q)){
        const stats=summarize(await api.getSessions(),Date.now())
        reply={text:(stats.today?'今天已保存 '+stats.today+' 分钟。':'今天还没有已保存的记录。')+'近七天共 '+stats.seven+' 分钟，进行中的计时不计入。',link:'history'}
      }else if(/挑一|推荐|安排|我有\s*\d+\s*分钟|待办/.test(q)){
        const minutes=q.match(/(\d+)\s*分钟/)
        const cap=minutes?Number(minutes[1]):null
        const tasks=(await api.listTasks({status:'todo'})).filter(t=>t.plannedMinutes>0&&(cap===null||t.plannedMinutes<=cap))
        tasks.sort((a,b)=>cap===null?a.plannedMinutes-b.plannedMinutes:b.plannedMinutes-a.plannedMinutes)
        const t=tasks[0]
        reply={text:t?'可以先做「'+t.title+'」，预计 '+t.plannedMinutes+' 分钟。'+(cap&&cap>t.plannedMinutes?'还剩 '+(cap-t.plannedMinutes)+' 分钟。':''):'没有时长合适的待办，可以从一次短专注开始。',link:'plans'}
      }
    }catch{reply={text:'暂时没读到数据，稍后再试。'}}
    if(id===version.current){set([...turns,reply]);lock.current=false;wait(false)}
  }
  return <View className="sf-page companion">
    <View className="sf-row"><Text className="sf-title">学习搭子</Text><Text className="reset" onClick={reset}>＋ 新对话</Text></View>
    {!messages.length?<View className="welcome">
      <View className="aura"><Image className="pal" mode="aspectFit" src={pal}/></View>
      <View className="headline">今天，想学点什么？</View>
      <Text className="sf-subtitle">我们先从一件小事开始吧。</Text>
    </View>:<ScrollView className="talk" scrollY scrollIntoView={'msg'+(messages.length-1)}>
      {messages.map((m,i)=><View key={i} id={'msg'+i} className={m.mine?'bubble mine':'bubble'}>
        {m.text}
        {m.link&&<View className="reset" onClick={()=>m.link==='history'?Taro.navigateTo({url:'/pages/history/index'}):Taro.switchTab({url:'/pages/plans/index'})}>{m.link==='history'?'查看学习记录 ›':'查看学习计划 ›'}</View>}
      </View>)}
      {busy&&<Text className="sf-muted">正在读取学习数据…</Text>}
    </ScrollView>}
    <View className="prompts">{['帮我挑一项','今日复盘','鼓励我'].map(q=><Text key={q} onClick={()=>ask(q)}>{q}</Text>)}</View>
    <View className="compose"><Input className="message-field" value={draft} maxlength={180} placeholder="我有 15 分钟，学什么好？" confirmType="send" onInput={e=>write(e.detail.value)} onConfirm={e=>ask(e.detail.value)}/><View onClick={()=>ask(draft)} className="send">↑</View></View>
    <View className="status-note">本地陪伴中 · 未接入大模型</View>
  </View>
}
