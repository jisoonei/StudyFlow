import Taro from '@tarojs/taro'
import { validStudy, Study } from './studyGuide'
type Target = 'plans' | 'focus'
type Transfer = { target:Target; state:Study; token:string; at:number }
let next:Transfer|undefined
export async function sendStudy(target:Target,state:Study,token:string){
  if (!token || !state.minutes || next) return
  const item={target,state,token,at:Date.now()}
  next=item
  const expiry=setTimeout(()=>{if(next===item)next=undefined},10000)
  try { await (target==='focus'?Taro.navigateTo({url:'/pages/focus/index'}):Taro.switchTab({url:'/pages/plans/index'})) }
  catch {
    clearTimeout(expiry)
    if(next===item)next=undefined
    Taro.showToast({title:'页面暂时无法打开，请重试',icon:'none'})
  }
}
export function takeStudy(target:Target,owner:string,token:string){
  const item=next
  next=undefined
  const now=Date.now()
  if (item && item.token===token && item.target===target && now>=item.at && now-item.at<10000)
    return validStudy(item.state,owner,now)
}

// Only prepare a draft. The plan page owns validation and saving.
export function proposedTask(raw:string,owner:string,now:number):Study|undefined {
  const q=raw.trim().replace(/[。！!]$/,'')
  const part=q.match(/^(?:请)?(?:帮我|给我|我想|我要)?(?:添加|创建|新增|新建|设置)(?:一个|一项|一条|个)?\s*(.+?)\s*([1-9]\d{0,2})\s*分钟$/)
  if(!part||!owner||+part[2]>180||!(/^(任务|待办)|(?:任务|待办)$/.test(part[1])))return
  const title=part[1].replace(/^(任务|待办)\s*/,'').replace(/的?(任务|待办)$/,'').trim()
  if(!title||title.length>36||/分钟|小时|然后|同时|提醒|明天|每天|取消|删除|别|不要|如果|任务|待办|[，,、?？；;]|\d$/.test(title))return
  return {title,minutes:+part[2],owner,at:now,turns:0}
}
