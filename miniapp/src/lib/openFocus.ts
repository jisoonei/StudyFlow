import {storeTimer} from './timerRecovery'
import {makeClientId} from './timer'
import Taro from '@tarojs/taro'
import { focusTaskKey } from './focusTask'
import { focusBusy } from './timerRecovery'
import { api } from '../api/client'

export async function openFocus(owner:string, taskId?:number) {
  if(!owner)return
  const url='/pages/focus/index'
  try {
    if(!focusBusy(owner) && taskId!=null) {
      const task=(await api.listTasks({status:'todo'})).find(t=>t.id===taskId)
      if(!task) return Taro.showToast({title:'任务已完成或已删除',icon:'none'})
      if(!focusBusy(owner)) {
        Taro.setStorageSync(focusTaskKey(owner),{id:task.id,title:task.title,collectionId:task.collectionId??null})
        storeTimer(owner,{kind:'focus',timer:{
          clientId:makeClientId(),mode:'free',description:'',collectionId:task.collectionId,
          targetSec:task.timerMode==='up'||task.plannedMinutes<=0?null:task.plannedMinutes*60,
          accumulatedSec:0,resumedAt:Date.now()
        }})
        await Taro.navigateTo({url})
        return
      }
    }
    const busy=focusBusy(owner)
    if(!busy)Taro.removeStorageSync(focusTaskKey(owner))
    await Taro.navigateTo({url})
    if(busy && taskId!=null) Taro.showToast({title:'已保留原计时，未更换任务',icon:'none'})
  } catch {
    Taro.showToast({title:'无法准备专注，请重试',icon:'none'})
  }
}
