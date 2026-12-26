// This worker never intercepts requests or caches authenticated responses.
self.addEventListener("push", event => {
  event.waitUntil((async()=>{
    const data=event.data?.json()
    if(!data || !(await self.registration.pushManager.getSubscription()))return
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true})
    if(windows.some(w=>w.visibilityState==="visible"))return
    await self.registration.showNotification(data.title,{body:data.body,tag:data.tag})
  })())
})
self.addEventListener("notificationclick", event=>{
  event.notification.close()
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true})
    const existing=windows.find(w=>new URL(w.url).origin===self.location.origin)
    if(existing){await existing.focus();existing.postMessage("sf-open-reminders")}
    else await self.clients.openWindow("/?view=reminders")
  })())
})
