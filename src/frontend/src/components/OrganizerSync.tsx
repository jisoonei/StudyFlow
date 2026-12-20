import {createContext, useContext, useEffect, useState, type ReactNode} from "react";
import {request, USE_MOCK} from "../api/client";
import {getToken} from "../lib/authToken";
import {getActiveAccount, accountScopedKey} from "../lib/account";
import {REMINDER_CHANGE, remindersStorageKey} from "../lib/reminders";
import {countdownsStorageKey} from "../lib/countdowns";
import {empty, merge, stable, type Choice, type Schedule, type Snapshot} from "../lib/organizerMerge";

const event = "studyflow:organizer-change";
const retry = "studyflow:sync-now";
const Status = createContext("");
const endpoint = "/v1/organizer";

export function SyncStatus(){
  const text=useContext(Status);
  return text ? <button type="button" title="立即同步" onClick={()=>window.dispatchEvent(new Event(retry))}
    style={{fontSize:12,color:"#71569b",padding:"5px 0"}}>↻ {text}</button> : null;
}

function parseRows(key:string){
  const rows = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(rows) || rows.some(r=>!r || typeof r.id!=="string")) throw Error("invalid cache");
  return rows;
}
function schedule({reminders,countdowns,start}:Schedule){return {reminders,countdowns,start};}

export default function OrganizerSync({owner, children}:{owner:string; children:ReactNode}){
  const [status,show]=useState("正在同步");
  const [conflict,setConflict]=useState<ReturnType<typeof merge>["conflicts"][number]>();
  useEffect(()=>{
    const token=getToken();
    if (!owner || !token || USE_MOCK || token==="mock-token") {show("仅本机");return;}
    const cache=accountScopedKey("studyflow:sync-base:v1") ?? "";
    const r=remindersStorageKey() ?? "", c=countdownsStorageKey() ?? "", s="studyflow:focus-start:"+owner;
    if(!cache || !r || !c) return;
    let stopped=false, running=false, queued=false, applying=false, verified=false;
    let retries=0;
    let choices:Choice[]=[];
    let timer:number | undefined;
    const current=()=>!stopped && token===getToken() && owner===getActiveAccount();
    const read=():Schedule=>({reminders:parseRows(r),countdowns:parseRows(c),start:localStorage.getItem(s)});
    function trigger(){
      if(!current() || applying) return;
      if(running){queued=true;return;}
      clearTimeout(timer);
      timer=window.setTimeout(run,180);
    }
    function changed(){if(!applying && current()){show("等待同步");trigger();}}
    function storage(e:StorageEvent){if(e.key && [r,c,s,cache].includes(e.key))trigger();}
    async function run(){
      if (!current() || running) return;
      running=true;
      const controller=new AbortController();
      const timeout=window.setTimeout(()=>controller.abort(),15000);
      const options={signal:controller.signal,cache:"no-store" as const};
      try {
        if(!verified){
          if((await request<{username:string}>("/auth/me",options)).username!==owner || !current()) throw Error("wrong account");
          verified=true;
        }
        const raw=localStorage.getItem(cache);
        const base:Snapshot=raw ? JSON.parse(raw) : {...empty,revision:0};
        const local=read();
        // Never interpret selectively cleared caches as explicit deletions.
        if((base.reminders.length && !localStorage.getItem(r)) || (base.countdowns.length && !localStorage.getItem(c))) throw Error("missing cache");
        const same=()=>current() && localStorage.getItem(cache)===raw && stable(read())===stable(local);
        const remote=await request<Snapshot|undefined>(endpoint+"?known="+base.revision,options) ?? base;
        if(!same()){queued=true;return;}
        if(!Number.isInteger(remote.revision) || remote.revision<base.revision) throw Error("server rollback");
        const {data,conflicts}=merge(base,local,remote,choices);
        setConflict(conflicts[0]);
        if(conflicts.length){show("同步冲突");return;}
        let revision=remote.revision;
        if(stable(data)!==stable(schedule(remote))){
          const result=await request<{revision:number}>(endpoint,{...options,method:"PUT",body:JSON.stringify({...data,revision})});
          if(result.revision!==revision+1) throw Error("unconfirmed");
          revision=result.revision;
        }
        if(!same()){queued=true;return;}
        applying=true;
        if(stable(data)!==stable(local)){
          localStorage.setItem(r,JSON.stringify(data.reminders));
          localStorage.setItem(c,JSON.stringify(data.countdowns));
          if(data.start) localStorage.setItem(s,data.start); else localStorage.removeItem(s);
          window.dispatchEvent(new Event(event));
          window.dispatchEvent(new Event(REMINDER_CHANGE));
        }
        const next=JSON.stringify({...data,revision});
        if(next!==raw)localStorage.setItem(cache,next);
        choices=[];
        retries=0;
        if(stable(read())!==stable(data)) queued=true;
        show(queued?"等待同步":"已同步");
      } catch(err) {
        if(!current())return;
        const code=(err as {status?:number}).status;
        if(code===409 && ++retries<=3)queued=true;
        show(code===404?"仅本机 · 云端服务待更新":code===422||code===413?"未同步 · 请检查数据":"未同步 · 点击重试");
      } finally {
        clearTimeout(timeout);
        applying=false;running=false;
        if(queued){queued=false;trigger();}
      }
    }
    function decide(e:Event){choices.push((e as CustomEvent<Choice>).detail);trigger();}
    const hooks:[string,EventListener][]=[[event,changed],[REMINDER_CHANGE,changed],["focus",trigger],["online",trigger],
      [retry,trigger],["studyflow:resolve",decide],["storage",storage as EventListener]];
    hooks.forEach(([key,fn])=>window.addEventListener(key,fn));
    const poll=window.setInterval(()=>{if(!document.hidden)trigger();},60000);
    void run();
    return ()=>{stopped=true;clearTimeout(timer);clearInterval(poll);hooks.forEach(([key,fn])=>window.removeEventListener(key,fn));};
  },[owner]);
  return <Status.Provider value={status}>
    {conflict && <div role="alert" style={{position:"fixed",zIndex:1000,top:14,left:"50%",transform:"translateX(-50%)",background:"white",padding:18,borderRadius:16,boxShadow:"0 5px 28px #49345f33",width:"min(92vw,440px)",maxHeight:"65vh",overflow:"auto",overflowWrap:"anywhere"}}>
      <strong>{conflict.title} · 同步冲突</strong><p>同一项有两处修改，请选择保留的版本。</p>
      {(["local","cloud"] as const).map(side=><button key={side} type="button" style={{display:"block",textAlign:"left",padding:10,color:"#6442a4"}}
        onClick={()=>{setConflict(undefined);window.dispatchEvent(new CustomEvent("studyflow:resolve",{detail:{side,stamp:conflict.stamp}}));}}>
        保留{side==="local"?"本机":"云端"} · {conflict[side]}</button>)}
    </div>}
    {children}
  </Status.Provider>;
}
