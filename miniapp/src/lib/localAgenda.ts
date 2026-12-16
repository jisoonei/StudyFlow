import Taro from '@tarojs/taro'
import { Entry, studyKey, validEntry } from './schedule'

export function readAgenda(owner:string,dates:boolean):Entry[] {
  if(!owner)return []
  const raw=Taro.getStorageSync(studyKey(owner,dates))
  if(raw===''||raw==null)return []
  if(!Array.isArray(raw)||!raw.every(e=>validEntry(e,dates)))throw Error('无法读取本机日程')
  return raw
}
export function updateAgenda(owner:string,dates:boolean,change:(rows:Entry[])=>Entry[]){
  if(!owner)throw Error('未登录')
  const rows=change(readAgenda(owner,dates)).sort((a,b)=>a.when.localeCompare(b.when))
  if(!rows.every(e=>validEntry(e,dates)))throw Error('时间无效')
  Taro.setStorageSync(studyKey(owner,dates),rows)
  Taro.eventCenter.trigger('sf-agenda-change')
  return rows
}
