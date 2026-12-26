export type ChatLine={type:"user"|"ai";text:string}
export type ChatThread={id:string;time:number;lines:ChatLine[]}
type Remote={revision:number;epoch:number;threads:ChatThread[];clearConfirmed?:boolean}
type Pending={epoch?:number;dirty:ChatThread[];clear?:boolean;clearId?:string}
type Store={
  get:()=>Pending|undefined
  put:(p:Pending)=>void
  show:(threads:ChatThread[],reset:boolean)=>void
  call:(method:"GET"|"PUT"|"DELETE",suffix:string,data?:Remote)=>Promise<Remote>
}

function recent(items:ChatThread[]){
  let left=30
  const out:ChatThread[]=[]
  for(const item of items){
    if(!left)break
    const lines=item.lines.slice(-left)
    out.push({...item,lines})
    left-=lines.length
  }
  return out
}

// Fetch before retry, so a clear on another device wins over an offline edit.
export function chatSync(store:Store){
  let running=false, again=false
  const read=()=>store.get()||{dirty:[]}
  async function reconcile(){
    const check=read().clearId
    let cloud=await store.call("GET",check?"?clearId="+check:"")
    let p=read()
    if(p.epoch!==undefined && p.epoch>cloud.epoch)return // stale response
    if(p.epoch!==undefined && p.epoch<cloud.epoch){
      // clear() discarded all prior edits. A lost DELETE reply must not discard
      // the new conversation started after that clear, or delete again.
      if(p.clear && check && p.clearId===check && cloud.clearConfirmed && cloud.epoch===p.epoch+1){
        p={epoch:cloud.epoch,dirty:p.dirty}
      }else{
        store.put({epoch:cloud.epoch,dirty:[]})
        store.show(cloud.threads,true)
        return
      }
    }
    if(p.clear){
      const clearId=p.clearId || Date.now().toString(36)+Math.random().toString(36).slice(2,14)
      store.put({...p,epoch:cloud.epoch,clearId})
      cloud=await store.call("DELETE","?revision="+cloud.revision+"&clearId="+clearId)
      const latest=read()
      if((latest.epoch??0)>=cloud.epoch)return
      store.put({epoch:cloud.epoch,dirty:latest.dirty})
    }else{
      store.put({...p,epoch:cloud.epoch})
    }
    if(!p.clear && p.dirty.length){
      cloud=await store.call("PUT","",{revision:cloud.revision,epoch:cloud.epoch,threads:p.dirty})
      const latest=read()
      if(latest.epoch!==cloud.epoch)return
      const sent=new Set(p.dirty.map(t=>JSON.stringify(t)))
      store.put({...latest,dirty:latest.dirty.filter(t=>!sent.has(JSON.stringify(t)))})
    }
    const remaining=read()
    if(!remaining.clear&&!remaining.dirty.length)store.show(cloud.threads,false)
    else again=true
  }
  async function sync(){
    if(running){again=true;return}
    running=true
    let conflicts=0
    try{
      do{
        again=false
        try{await reconcile()}
        catch(error){
          if((error as {status?:number})?.status!==409 || ++conflicts>=3)return
          again=true
        }
      }while(again)
    }finally{running=false}
  }
  return {sync,save(t:ChatThread){
    const p=read()
    store.put({...p,dirty:recent([t,...p.dirty.filter(x=>x.id!==t.id)])})
    void sync()
  },clear(){
    store.put({epoch:read().epoch,dirty:[],clear:true})
    store.show([],true)
    void sync()
  }}
}

export function queryFor(question:string,previous:string){
  return /多久|多长时间|多少(?:分钟|小时|时间|次)|几次|几分钟|几小时|时长/.test(question) ||
    (!!previous && /^(?:那|那么)?(?:今天|今日|昨天|昨日|前天|本周|这周|上周|本月|这个月|上个月|上月|最近七天|最近7天|累计|总共)[呢啊吗？?。]*$/.test(question))
}
