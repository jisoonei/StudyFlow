import {useEffect} from 'react'
import Taro from '@tarojs/taro'
import {api} from '../api/client'
import {useAuth} from '../lib/auth'
import {accept,cacheFor} from '../lib/localAgenda'
import {merge,stable,type Choice,type Snapshot} from '../lib/organizerMerge'

export function AgendaSync(){
  const {username:owner,token}=useAuth()
  useEffect(()=>{
    if(!owner||!token)return
    let active=true, busy=false, again=false, verified=false, notified=false
    async function sync(){
      if(!active)return
      if(busy){again=true;return}
      busy=true
      try{
        if(!verified){
          if((await api.me(token)).username!==owner||!active)return
          verified=true
        }
        const choices:Choice[]=[]
        for(let n=0;n<3&&active;n++){
          const cloud=await api.readOrganizer(token) as Snapshot
          if(!active)return
          if(!Number.isSafeInteger(cloud.revision)||!Array.isArray(cloud.reminders)||!Array.isArray(cloud.countdowns))throw Error()
          const before=cacheFor(owner)
          // The start-date synchronizer owns start. Always echo the latest revision's value.
          const remote={reminders:cloud.reminders,countdowns:cloud.countdowns,start:null}
          let result=merge(before.base,before.local,remote,choices)
          for(const c of result.conflicts){
            if(!active)return
            const answer=await Taro.showModal({title:c.title,content:'本机 '+c.local+'\n云端 '+c.cloud,confirmText:'用本机',cancelText:'用云端'})
            if(!answer.confirm&&!answer.cancel)return
            choices.push({stamp:c.stamp,side:answer.confirm?'local':'cloud'})
          }
          if(!active)return
          if(result.conflicts.length)result=merge(before.base,before.local,remote,choices)
          if(stable(cacheFor(owner).local)!==stable(before.local)){again=true;return}
          const saved=result.data
          if(stable(saved)!==stable(remote)){
            try{
              const ack=await api.writeOrganizer(token,{...cloud,...saved,start:cloud.start})
              if(ack.revision!==cloud.revision+1)throw Error()
            }catch(e){if((e as {status?:number}).status===409)continue;throw e}
          }
          if(active&&(stable(before.local)!==stable(saved)||stable(before.base)!==stable(saved)))accept(owner,before,saved)
          notified=false
          return
        }
        throw Error()
      }catch{
        if(active&&!notified){
          notified=true
          Taro.showToast({title:'日程待同步',icon:'none'})
        }
      }finally{
        busy=false
        if(again&&active){again=false;void sync()}
      }
    }
    const run=()=>{void sync()}
    const online=(e:{isConnected:boolean})=>{if(e.isConnected)run()}
    let timer:ReturnType<typeof setInterval>
    const pause=()=>clearInterval(timer)
    const resume=()=>{pause();run();timer=setInterval(run,60000)}
    Taro.eventCenter.on('sf-agenda-dirty',run)
    Taro.onNetworkStatusChange(online)
    Taro.onAppShow(resume)
    Taro.onAppHide(pause)
    resume()
    return ()=>{active=false;pause();Taro.eventCenter.off('sf-agenda-dirty',run);Taro.offNetworkStatusChange(online);Taro.offAppShow(resume);Taro.offAppHide(pause)}
  },[owner,token])
  return null
}
