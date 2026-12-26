import {useEffect,useState} from "react";
import {toast} from "sonner";
import {request,USE_MOCK} from "../api/client";
import {getToken} from "../lib/authToken";
import {getActiveAccount} from "../lib/account";

const key="sf:push-owner";
export function subscribed(){
  try{return !!getActiveAccount()&&localStorage.getItem(key)===getActiveAccount()}
  catch{return false}
}
export async function unsubscribeDevice(){
  if(!subscribed())return;
  const token=getToken();
  const endpoint=localStorage.getItem(key+":endpoint");
  localStorage.removeItem(key);
  localStorage.removeItem(key+":endpoint");
  // Start the authenticated request before logout clears the token.
  const cleanup=endpoint?request("/v1/push/web",{method:"DELETE",body:JSON.stringify({endpoint})}).then(()=>true,()=>false):undefined;
  const reg=await navigator.serviceWorker?.getRegistration("/reminder-sw.js");
  const sub=await reg?.pushManager.getSubscription();
  if(sub&&(!endpoint||endpoint===sub.endpoint)){
    await sub.unsubscribe();
    if(!endpoint&&token===getToken())await request("/v1/push/web",{method:"DELETE",body:JSON.stringify({endpoint:sub.endpoint})});
  }
  if(cleanup&&!await cleanup)throw Error();
}
export default function BackgroundPush(){
  const [publicKey,setKey]=useState("");
  const [on,setOn]=useState(subscribed);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    if(USE_MOCK||!("serviceWorker" in navigator)||!("PushManager" in window))return;
    let active=true;
    request<{publicKey:string|null}>("/v1/push/config").then(c=>{if(active)setKey(c.publicKey||"")}).catch(()=>{});
    return ()=>{active=false};
  },[]);
  async function toggle(){
    const owner=getActiveAccount(), token=getToken();
    if(!owner||!token||busy)return;
    setBusy(true);
    try{
      if(on){await unsubscribeDevice();return}
      if(await Notification.requestPermission()!=="granted")throw Error();
      await navigator.serviceWorker.register("/reminder-sw.js");
      const reg=await navigator.serviceWorker.ready;
      const previous=await reg.pushManager.getSubscription();
      if(previous&&!subscribed())await previous.unsubscribe();
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
      try{
        if(token!==getToken()||owner!==getActiveAccount())throw Error();
        await request("/v1/push/web",{method:"PUT",body:JSON.stringify({...sub.toJSON(),expirationTime:undefined,zone:Intl.DateTimeFormat().resolvedOptions().timeZone})});
        if(token!==getToken()||owner!==getActiveAccount())throw Error();
        localStorage.setItem(key+":endpoint",sub.endpoint);
        localStorage.setItem(key,owner);
      }catch(e){await sub.unsubscribe();throw e}
    }catch{toast.error("后台推送设置未完成")}
    finally{setBusy(false);setOn(subscribed())}
  }
  return publicKey||on?<div className="sf-reminder-setting"><strong>后台推送</strong>
    <button type="button" disabled={busy} aria-pressed={on} onClick={toggle}>{on?"关闭":"开启"}</button></div>:null;
}
