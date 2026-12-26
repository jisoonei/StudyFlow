import {interpret, report} from '../../lib/conversation'
import {guide, validStudy, readRequest, Study, Guide} from '../../lib/studyGuide'
import {sendStudy, proposedTask} from '../../lib/guideTransfer'
import { useEffect, useMemo, useRef, useState } from 'react'
import { View, Text, Image, Input, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import {chatSync,ChatThread,queryFor} from '../../lib/chatSync'
import { api,request } from '../../api/client'
import { useAuth } from '../../lib/auth'
import { summarize } from '../../lib/study'
import { openFocus } from '../../lib/openFocus'
import { readAgenda } from '../../lib/localAgenda'
import { alarmLabel, nextEntry, remaining } from '../../lib/schedule'
import { suggest, Context } from '../../lib/coach'
import { snapshot } from '../../lib/timerRecovery'
import pal from '../../assets/offer.webp'
import './style.scss'

const insights=process.env.TARO_APP_COMPANION_INSIGHTS==='true'
type Message = { guide?:Guide; choices?:Context['choices']; mine?:boolean; text:string; taskId?:number; link?:'plans'|'history'|'bell'|'date'|'focus' }
export default function Assistant(){
  const {token}=useAuth()
  return token?<Chat key={token}/>:<View className="sf-empty">请先登录后使用学习搭子</View>
}
function Chat(){
  const {username,token}=useAuth()
  const studying=useRef<Study>()
  const [messages,set]=useState<Message[]>([])
  const [draft,write]=useState('')
  const [busy,wait]=useState(false)
  const context=useRef<Context>()
  const version=useRef(0)
  useEffect(()=>()=>{ version.current++;context.current=undefined },[])
  const [bottom,setBottom]=useState(0)
  useEffect(()=>{
    if(!messages.length){setBottom(0);return}
    // Wait for layout and change the scroll target even after the 20-message cap.
    let active=true
    Taro.nextTick(()=>{if(active)setBottom(last=>last===100000?100001:100000)})
    return ()=>{active=false}
  },[messages])
  const lock=useRef(false)
  const thread=useRef('')
  const archive='sf:chat:v2:'+encodeURIComponent(username)
  const [past,history]=useState<ChatThread[]>(()=>{
    const p=Taro.getStorageSync(archive+':pending')
    const dirty:ChatThread[]=p?.dirty||[]
    const saved:ChatThread[]=p?.clear?[]:Taro.getStorageSync(archive)||[]
    return [...dirty,...saved.filter(t=>!dirty.some(d=>d.id===t.id))]
  })
  const [limit,more]=useState(0)
  const touch=useRef<number>()
  const atTop=useRef(true)
  const reset=()=>{atTop.current=true;thread.current='';more(0);studying.current=undefined;version.current++;context.current=undefined;lock.current=false;set([]);write('');wait(false)}
  const cloud=useMemo(()=>{
    const key=archive+':pending'
    let verified=false
    return chatSync({
      get:()=>Taro.getStorageSync(key)||undefined,
      put:data=>Taro.setStorageSync(key,data),
      show:(items,cleared)=>{
        Taro.setStorageSync(archive,items)
        history(items)
        if(cleared)reset()
      },
      async call(method,suffix,data){
        if(!verified)verified=(await api.me(token)).username===username
        if(!verified)throw Error()
        return request('/v1/chat/history'+suffix,{expectedToken:token,method,data})
      }
    })
  },[archive,token,username])
  useEffect(()=>{
    void cloud.sync()
    const timer=setInterval(cloud.sync,60000)
    return ()=>clearInterval(timer)
  },[cloud])
  useEffect(()=>{
    if(!messages.length)return
    if(!thread.current)thread.current=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
    const item:ChatThread={id:thread.current,time:Date.now(),lines:messages.map(m=>({type:m.mine?'user':'ai',text:m.text.slice(0,1500)}))}
    try{cloud.save(item);history(old=>[item,...old.filter(t=>t.id!==item.id)].slice(0,30))}catch{Taro.showToast({title:'对话保存失败',icon:'none'})}
  },[cloud,messages])
  const older=past.filter(t=>t.id!==thread.current).reverse().flatMap(t=>t.lines)
  const take=Math.min(limit,30-messages.length)
  const visible=take>0?older.slice(-take):[]
  function pull(){if(!busy)more(n=>Math.min(n+5,30))}
  async function ask(value:string){
    let q=value.trim()
    if(!q||lock.current)return
    lock.current=true
    const id=++version.current
    const turns=[...messages.slice(-28),{mine:true,text:q}]
    set(turns);write('');wait(true)
    const previous=context.current
    context.current=undefined
    let reply:Message={text:'我可以帮你挑待办、查提醒和倒数日、复盘学习记录。试试“我有 15 分钟，学什么好？”'}
    try {
      const prior=validStudy(studying.current,username,Date.now())
      studying.current=undefined
      const at=Date.now()
      const intent=interpret(q,username,at,prior)
      if(intent?.kind==='budget')q='我有'+intent.minutes+'分钟帮我安排一项'
      if(intent?.kind==='agenda')q='下次提醒'
      const advice=intent?.kind==='answer'?intent.answer:guide(q,username,at,prior)
      const proposed=proposedTask(q,username,Date.now())
      const last=messages.slice().reverse().find(m=>m.mine)?.text||''
      const result=queryFor(q,last)?await request<{answer:string|null}>('/v1/chat/assist',{method:'POST',expectedToken:token,data:{question:q,previous:last}}).catch(()=>null):null
      if(id!==version.current)return
      if(result?.answer){
        reply={text:result.answer,link:'history'}
      }else if(intent?.kind==='time'){
        const records=await api.getSessions()
        if(id!==version.current)return
        reply={text:report(records,intent.windows,at),link:'history'}
      }else if(proposed){
        studying.current=proposed
        reply={text:`「${proposed.title}」${proposed.minutes} 分钟。点“设为待办”可预填，保存后才会添加。`,guide:{text:"",state:proposed}}
      }else if(advice) {
        studying.current=advice.state
        reply={text:advice.text,guide:advice}
      }else if (prior?.minutes && /^(去专注|开始专注|开始吧|设为待办|加入计划|添加待办)$/.test(q)){
        const target=/专注|开始/.test(q)?'focus':'plans'
        reply={text:target==='plans'?'请在计划页确认草稿，保存后才会添加。':'请在专注页确认后再开始。'}
        await sendStudy(target,prior,token)
      }else if (/^(取消|算了|不用了)$/.test(q)){
        reply={text:'已放下刚才的建议，原来的任务和计时没有变化。'}
      }else if (/^(不要|不用|别|不想|不需要|如果|假如)/.test(q)){
        reply={text:'这次先不操作。'}
      }else {
      q=readRequest(q)
      const coach=insights?await suggest(q,username,previous,api,{clock:Date.now,timer:()=>snapshot(username)}):undefined
      if(id!==version.current)return
      if(coach?.reply){
        const result=coach.reply
        context.current=coach.context
        reply={text:result.text,choices:result.tasks?.rows,link:result.page==='plan'?'plans':result.page}
      }else if(/倒计时|倒数|考试|提醒/.test(q)){
        const dates=!q.includes('提醒')
        const entries=readAgenda(username,dates)
        const tasks=entries.some(e=>e.taskId)?await api.listTasks({status:'todo'}):[]
        const now=new Date()
        const entry=nextEntry(entries.filter(e=>!e.taskId||tasks.some(t=>t.id===e.taskId)),dates,now)
        reply={text:entry?'「'+entry.title+'」'+(dates?remaining(entry,now):'，'+alarmLabel(entry,now)+' 提醒。'):
          dates?'还没有即将到来的倒数日。':'暂无启用中的提醒。',link:dates?'date':'bell'}
      }else if(/专注|开始学习/.test(q)&&!q.includes('分钟')){
        reply={text:'去专注页确认任务和时长后再开始。',link:'focus'}
      }else if(/鼓励|学不动|加油|好累/.test(q)){
        reply={text:'先歇一会儿吧。回来时，只读一小段或做一道题，再决定要不要继续。'}
      }else if(/复盘|总结|学了多久|今天学了/.test(q)){
        const stats=summarize(await api.getSessions(),Date.now())
        reply={text:(stats.today?'今天已保存 '+stats.today+' 分钟。':'今天还没有已保存的记录。')+'近七天共 '+stats.seven+' 分钟，进行中的计时不计入。',link:'history'}
       }else if(/有哪些待办|我的待办有哪些|查看待办|待办清单/.test(q)){
        const tasks=await api.listTasks({status:'todo'})
        reply={text:tasks.length?'当前有 '+tasks.length+' 项待办。':'现在没有待办。',choices:tasks.slice(0,5).map(t=>({id:t.id,title:t.title,plannedMinutes:t.plannedMinutes,subjectId:t.subjectId})),link:'plans'}
      }else if(/挑一|推荐|安排|我有\s*\d+\s*分钟|待办/.test(q)){
        const minutes=q.match(/(\d+)\s*分钟/)
        const cap=minutes?Number(minutes[1]):null
        const tasks=(await api.listTasks({status:'todo'})).filter(t=>t.plannedMinutes>0&&(cap===null||t.plannedMinutes<=cap))
        tasks.sort((a,b)=>cap===null?a.plannedMinutes-b.plannedMinutes:b.plannedMinutes-a.plannedMinutes)
        const t=tasks[0]
        reply={text:t?'可以先做「'+t.title+'」，预计 '+t.plannedMinutes+' 分钟。'+(cap&&cap>t.plannedMinutes?'还剩 '+(cap-t.plannedMinutes)+' 分钟。':''):'没有时长合适的待办，可以从一次短专注开始。',link:t?'focus':'plans',taskId:t?.id}
      }
      }
    }catch{reply={text:'暂时没读到数据，稍后再试。'}}
    if(id===version.current){set([...turns,reply]);lock.current=false;wait(false)}
  }
  return <View className="sf-page companion">
    <View className="sf-row"><Text className="sf-title">学习搭子</Text><Text className="reset" onClick={reset}>＋ 新对话</Text></View>
    <View style={{display:'flex',flex:1,minHeight:0,flexDirection:'column'}}
      onTouchStart={e=>{touch.current=atTop.current?(e as unknown as {touches:Touch[]}).touches[0]?.clientY:undefined}}
      onTouchEnd={e=>{if(touch.current!=null&&(e as unknown as {changedTouches:Touch[]}).changedTouches[0]?.clientY-touch.current>45)pull();touch.current=undefined}}>
    {!messages.length&&!visible.length?<View className="welcome">
      <View className="aura"><Image className="pal" mode="aspectFit" src={pal}/></View>
      <View className="headline">今天，想学点什么？</View>
      <Text className="sf-subtitle">也可以问我「下次提醒」或「最近的倒数日」。</Text>
    </View>:<ScrollView className="talk" scrollY scrollTop={bottom} onScroll={e=>{atTop.current=e.detail.scrollTop<=1}}>
      {visible.map((m,i)=><View key={'past'+i} className={m.type==='user'?'bubble mine':'bubble'}>{m.text}</View>)}
      {!!visible.length&&<Text className="reset" onClick={async()=>{
        if((await Taro.showModal({title:'清空对话记录？',content:'同时清空其他设备上的对话记录。'})).confirm)cloud.clear()
      }}>清空记录</Text>}
      {messages.map((m,i)=><View key={i} id={'msg'+i} className={m.mine?'bubble mine':'bubble'}>
        {m.text}
        {m.guide && i===messages.length-1 && !busy && <View className="guide-options">
          {[...(m.guide.prompts||[]),...(m.guide.state?.minutes?['去专注','设为待办']:[])].map(label=>
            <Text key={label} className="guide-option" onClick={()=>{
              if(m.guide?.state&&!validStudy(studying.current,username,Date.now())) {
                Taro.showToast({title:'建议已过期，请重新说明',icon:'none'})
                return
              }
              void ask(label)
            }}>{label}</Text>)}
        </View>}
        {m.choices?.map((choice,j)=><View className="coach-choice" key={choice.id}>
          <View>{j+1}. {choice.title} · {choice.plannedMinutes} 分钟</View>
          {choice.group&&<View className="sf-muted">{choice.group} · #{choice.id}</View>}
          <View className="coach-action" onClick={()=>openFocus(username,choice.id)}>{j===0?'准备专注 ›':'选择第 '+(j+1)+' 项 ›'}</View>
        </View>)}
        {!!m.choices?.length && context.current && i===messages.length-1&&<View className="coach-action" onClick={()=>ask('换一个')}>换一个</View>}
        {m.link&&<View className="reset" onClick={()=>{
          if(m.link==='focus')void openFocus(username,m.taskId)
          else if(m.link==='plans')void Taro.switchTab({url:'/pages/plans/index'})
          else if(m.link==='history')void Taro.switchTab({url:'/pages/history/index'})
          else void Taro.navigateTo({url:'/pages/hub/index?mode='+m.link})
        }}>{{history:'查看学习记录',plans:'查看待办',focus:'准备专注',bell:'查看学习提醒',date:'查看倒数日'}[m.link]} ›</View>}
      </View>)}
      {busy&&<Text className="sf-muted">正在读取学习数据…</Text>}
    </ScrollView>}</View>
    <View className="prompts">{['帮我挑一项','今日复盘','鼓励我'].map(q=><Text key={q} onClick={()=>ask(q)}>{q}</Text>)}</View>
    <View className="compose"><Input className="message-field" value={draft} maxlength={180} placeholder="我有 15 分钟，学什么好？" confirmType="send" onInput={e=>write(e.detail.value)} onConfirm={e=>ask(e.detail.value)}/><View onClick={()=>ask(draft)} className="send">↑</View></View>

  </View>
}
