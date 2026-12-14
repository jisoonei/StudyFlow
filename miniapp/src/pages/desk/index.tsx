import { useState, useRef, useEffect } from 'react'
import { View, Image, Text, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useVisibleData } from '../../lib/useVisibleData'
import { useAuth } from '../../lib/auth'
import { recentBooks, remark, time, Book } from '../../lib/books'
import { api } from '../../api/client'
import { AppButton } from '../../components/ui'
import peek from '../../assets/peek.webp'
import offer from '../../assets/offer.webp'
import reach from '../../assets/reach.webp'
import hold from '../../assets/hold.webp'
import stamp from '../../assets/stamp.webp'
import './style.scss'

async function load() {
  const [events,subjects]=await Promise.all([api.getSessions(),api.listSubjects()])
  return {books:recentBooks(events,Date.now()), subjects}
}
function Spine({b,chosen=false,onClick}:{b:Book;chosen?:boolean;onClick:()=>void}) {
  const cover=b.style
  return <View onClick={onClick} className="spine" style={{
    backgroundColor:cover['--cover'],height:Taro.pxTransform(parseInt(cover['--height'])*1.72),
    transform:'translateY('+(chosen?'-5px':'0')+') rotate('+cover['--angle']+')'}}>
    <Text>{b.day.getUTCMonth()+1}</Text><Text>月</Text><Text>{b.day.getUTCDate()}</Text><Text>日</Text>
  </View>
}
export default function Desk(){
  const {token,username}=useAuth()
  return token?<Journal key={token} owner={username}/>:<View className="sf-empty">请先登录</View>
}
function Journal({owner}:{owner:string}){
  const {data,failed,refresh}=useVisibleData(load)
  const [selected,select]=useState<number>()
  const [gift,give]=useState<number>()
  const [moving,move]=useState(false)
  const [ticket,show]=useState(false)
  const [ink,press]=useState(false)
  const timer=useRef<ReturnType<typeof setTimeout>>()
  useEffect(()=>()=>clearTimeout(timer.current),[])
  if(!data) return <View className="sf-page"><AppButton onClick={refresh}>{failed?'读取失败，重试':'正在整理手记…'}</AppButton></View>
  const {books,subjects}=data
  const book=books.find(b=>b.start===selected)||books[books.length-1]
  const offered=books.find(b=>b.start===gift)
  const open=(b:Book)=>{clearTimeout(timer.current);move(false);give(undefined);select(b.start);show(false);press(false)}
  function pick(){
    if(moving)return
    if(offered && books.length===1)return open(offered)
    const pool=books.filter(b=>b!==offered && b!==book)
    const options=pool.length?pool:books.filter(b=>b!==offered)
    const b=options[Math.floor(Math.random()*options.length)]
    give(undefined);move(true)
    timer.current=setTimeout(()=>{give(b.start);move(false)},440)
  }
  const key='sf_desk:v1:'+encodeURIComponent(owner)+':'+book?.start
  const signed=!!Taro.getStorageSync(key)
  const claim=()=>{
    if(signed||!book?.pair||ink)return
    try{Taro.setStorageSync(key,Date.now());press(true)}
    catch{Taro.showToast({title:'未保存，请重试',icon:'none'})}
  }
  const pair=book?.pair
  return <View className="sf-page room">
    <View className="room-title">荣誉小窝</View>
    <View className="desk">
      <View className="desk-head"><Text className="desk-title">我的书桌</Text><Text>{ticket?'轻点小票签收':offered?'点书接过手记':'近七天 · 一天一本'}</Text></View>
      {ticket&&book?<View className="ticket-scene">
        <Image src={hold} className="holder" mode="aspectFit"/>
        <View className="ticket" onClick={claim}>
          <View>又回来啦 · {book.label}</View>
          <View className="desk-title">{pair?.first.title||pair?.first.notes?.split('：').slice(1).join('：')||'学习手记'}</View>
          <View>当天共 {book.total} 分钟</View>
          {pair&&<View>{time(pair.first)} → {time(pair.second)}</View>}
          {signed||ink?<Image mode="aspectFit" src={stamp} className={ink?'seal tapped':'seal'}/>:<Text>领取爪印 ›</Text>}
        </View>
      </View>:<>
        <View className="scene">
          <View className="shelf">{books.map(b=><View key={b.start} style={{visibility:b===offered?'hidden':'visible'}}><Spine b={b} chosen={book===b} onClick={()=>open(b)}/></View>)}</View>
          <View className={'desk-pal'+(moving?' reaching':'')}>
            <Image className="desk-img" mode="aspectFit" src={moving?reach:offered?offer:peek}/>
            {offered&&<View className="in-paw" onClick={()=>open(offered)}><Spine b={offered} onClick={()=>open(offered)}/></View>}
          </View>
        </View>
        <View className="wood">
          {book?<View className="journal" key={book.start}><View className="paper">
            <View className="sf-row"><Text className="date-title">{book.label}</Text><Text>{book.pages.length} 笔学习 · 共 {book.total} 分钟</Text></View>
            <View className="margin-note"><View>学伴批注</View><View className="quote">「{remark(book)}」</View><View className="sign">—— 值班水獭</View></View>
            <ScrollView scrollY className="entries">{book.pages.map(e=><View key={e.id} className="entry">
              <Text>{time(e)}</Text><View>{e.title||subjects.find(s=>s.id===e.subjectId)?.name||'自由专注'}{e.notes&&<View className="memo">{e.notes}</View>}</View><Text>{e.duration} 分</Text>
            </View>)}</ScrollView>
          </View>
          {(pair||signed)&&<View className="stub" onClick={()=>{open(book);show(true)}}>{signed?'已签收':'抽出小票 ✦'}</View>}
          </View>:<View>完成一次专注，这里就会多一本手记。</View>}
        </View>
      </>}
      {book&&<View className="desk-control" onClick={()=>ticket?open(book):pick()}>{ticket?'返回手记':offered?books.length>1?'换一本':'接过这本书':'让水獭挑一本'}</View>}
    </View>
    <View className="room-foot" onClick={()=>Taro.navigateTo({url:'/pages/history/index'})}>查看全部学习记录 ›</View>
  </View>
}
