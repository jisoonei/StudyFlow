export type ChatLine={type:"user"|"ai";text:string}
export type ChatThread={id:string;time:number;lines:ChatLine[]}
type Remote={revision:number;epoch:number;threads:ChatThread[]}
type Pending={epoch?:number;dirty:ChatThread[];clear?:boolean}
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
  async function sync(){
    if(running){again=true;return}
    running=true
    try{
      do{
        again=false
        let cloud=await store.call("GET","")
        const p=read()
        if((p.epoch??0)<cloud.epoch && p.epoch!==undefined){
          store.put({epoch:cloud.epoch,dirty:[]})
          store.show(cloud.threads,true)
          continue
        }
        store.put({...p,epoch:cloud.epoch})
        if(p.clear){
          cloud=await store.call("DELETE","?revision="+cloud.revision)
          const latest=read()
          store.put({epoch:cloud.epoch,dirty:latest.dirty})
          again=!!latest.dirty.length
        }else if(p.dirty.length){
          cloud=await store.call("PUT","",{...cloud,threads:p.dirty})
          const latest=read()
          const sent=new Set(p.dirty.map(t=>JSON.stringify(t)))
          store.put({...latest,dirty:latest.dirty.filter(t=>!sent.has(JSON.stringify(t)))})
        }
        const remaining=read()
        if(!remaining.clear&&!remaining.dirty.length)store.show(cloud.threads,false)
        else again=true
      }while(again)
    }catch{/* offline or concurrent change: retry on wake */}
    finally{running=false}
  }
  return {sync,save(t:ChatThread){
    const p=read()
    store.put({...p,dirty:recent([t,...p.dirty.filter(x=>x.id!==t.id)])})
    void sync()
  },clear(){
    store.put({...read(),dirty:[],clear:true})
    store.show([],true)
    void sync()
  }}
}

export function queryFor(question:string,previous:string){
  return /多久|多长时间|多少(?:分钟|小时|时间|次)|几次|几分钟|几小时|时长/.test(question) ||
    (!!previous && /^(?:那|那么)?(?:今天|今日|昨天|昨日|前天|本周|这周|上周|本月|这个月|上个月|上月|最近七天|最近7天|累计|总共)[呢啊吗？?。]*$/.test(question))
}
