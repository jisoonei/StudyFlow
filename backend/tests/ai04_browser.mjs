// Local CI only. No real model, production URL, secrets or production data.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
const require = createRequire(process.env.PLAYWRIGHT_DIR + "/package.json");
const { chromium } = require("playwright");
const api = "http://127.0.0.1:8000/api/v1";
async function call(method, path, token, body, status = 200) {
  const res = await fetch(api+path, {
    method, headers: {"Content-Type":"application/json", ...(token?{Authorization:"Bearer "+token}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})
  });
  assert.equal(res.status,status,method+" "+path);
  return status===204?null:res.json();
}
async function seed(username, title, duration) {
  const { token } = await call("POST","/auth/register",null,{username,password:"pass123456"},201);
  await call("PUT","/profile",token,{name:username});
  const id = await call("POST","/tasks",token,{title,plannedMinutes:25},201);
  await call("POST","/sessions",token,{duration,clientId:randomUUID()},201);
  return { username, token, id };
}
const a=await seed("ai04a","甲的学习任务",19);
const b=await seed("ai04b","乙的学习任务",7);
const browser=await chromium.launch({headless:true});
const viewport={width:1280,height:900};
const contextOptions={viewport,reducedMotion:"reduce"};
async function newPage(){
  const context=await browser.newContext(contextOptions);
  await context.route("**/*",route=>{
    const url=new URL(route.request().url());
    if (["http:","https:"].includes(url.protocol)&&!["127.0.0.1","localhost"].includes(url.hostname))
      return route.abort();
    return route.continue();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(20000);
  return {page,context};
}
async function login(page, user, url) {
  if(url)await page.goto(url,{waitUntil:"domcontentloaded"});
  await page.locator("#login-username").fill(user.username);
  await page.locator("#login-password").fill("pass123456");
  await page.locator(".sf-login-submit").click();
  await page.locator(".sf-shell").waitFor();
}
async function openChat(page){
  if(await page.locator('[data-ocid="study_tips.page"]').count())return;
  await page.locator('[data-ocid="nav.study-tips.link"]:visible').click();
  await page.locator('[data-ocid="study_tips.page"]').waitFor();
}
async function send(page,text){
  await page.getByRole("textbox",{name:"给学习搭子发消息"}).fill(text);
  await page.getByRole("button",{name:"发送消息",exact:true}).click();
}
const assistantPost=r=>r.request().method()==="POST"&&r.url().endsWith("/api/v1/assistant/chat");
const assistantDelete=r=>r.request().method()==="DELETE"&&r.url().includes("/api/v1/assistant/conversations/");
async function withResponse(page, action, status){
  const pending=page.waitForResponse(assistantPost);
  await action();
  const res=await pending;
  assert.equal(res.status(),status);
  return res.json();
}
async function waitText(page,text){await page.getByText(text,{exact:false}).first().waitFor();}
async function noHorizontalOverflow(page){
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
}
try {
  const local=await newPage();
  let localCalls=0;
  local.page.on("request",r=>{if(r.url().includes("/api/v1/assistant/"))localCalls++;});
  await login(local.page,a,"http://127.0.0.1:4174/");
  await openChat(local.page);
  await waitText(local.page,"本地陪伴中");
  await send(local.page,"如何复习英语");
  await local.page.locator(".sf-companion-message.is-companion").waitFor();
  await local.page.getByRole("button",{name:"帮我安排学习",exact:true}).click();
  await waitText(local.page,"甲的学习任务");
  assert.equal(localCalls,0);
  await local.context.close();
  console.log("PASS default local mode and no assistant request");
  const web=await newPage();
  const p=web.page;
  await login(p,a,"http://127.0.0.1:4173/");
  await openChat(p);
  const first=await withResponse(p,()=>p.getByRole("button",{name:"帮我安排学习",exact:true}).click(),200);
  assert.equal(first.context.mode,"plan");
  await waitText(p,"甲的学习任务");
  assert.equal(await p.getByText("乙的学习任务",{exact:true}).count(),0);
  await waitText(p,"模拟联调 · 非真实 AI");
  await p.setViewportSize({width:390,height:844});
  await noHorizontalOverflow(p);
  const second=await withResponse(p,()=>send(p,"为什么"),200);
  assert.equal(second.conversation.id,first.conversation.id);
  assert.equal(second.conversation.turns,2);
  assert.equal(second.context,undefined);
  await p.locator(".sf-companion-mock-label").nth(1).waitFor();
  const cleared=p.waitForResponse(assistantDelete);
  await p.getByRole("button",{name:"新对话",exact:true}).click();
  assert.equal((await cleared).status(),204);
  await p.getByRole("heading",{name:"今天，想学点什么？"}).waitFor();
  await call("POST","/assistant/chat",a.token,{message:"学习",clientRequestId:randomUUID(),conversationId:first.conversation.id},409);
  const recap=await withResponse(p,()=>p.getByRole("button",{name:"看看今日进度",exact:true}).click(),200);
  assert.equal(recap.context.todayMinutes,19);
  assert.equal(recap.context.weekMinutes,19);
  assert.notEqual(recap.conversation.id,first.conversation.id);
  await waitText(p,"近七日累计 19 分钟");
  const exhausted=await withResponse(p,()=>p.getByRole("button",{name:"帮我安排学习",exact:true}).click(),429);
  assert.ok(exhausted.detail);
  await waitText(p,"模拟服务暂不可用");
  await waitText(p,"甲的学习任务");
  await noHorizontalOverflow(p);
  console.log("PASS real owner context, short follow-up, clear, 390px, 429 fallback");
  await p.setViewportSize(viewport);
  await p.locator('[data-ocid="nav.logout_button"]:visible').click();
  await login(p,b);
  await openChat(p);
  assert.equal(await p.getByText("甲的学习任务",{exact:true}).count(),0);
  const planB=await withResponse(p,()=>p.getByRole("button",{name:"帮我安排学习",exact:true}).click(),200);
  assert.equal(planB.context.pending,1);
  await waitText(p,"乙的学习任务");
  await call("DELETE","/tasks/"+b.id,b.token,undefined,204);
  await p.locator(".sf-companion-task-row").filter({hasText:"乙的学习任务"}).getByRole("button",{name:"开始",exact:true}).click();
  await waitText(p,"该任务已完成或删除");
  console.log("PASS account switch and stale task guard");
  // Hold a request at the browser boundary; stop must discard it, without retry.
  let seen, release;
  const observed=new Promise(resolve=>{seen=resolve;});
  const held=new Promise(resolve=>{release=resolve;});
  const pattern="**/api/v1/assistant/chat";
  let requests=0;
  const delayed=async route=>{
    if(route.request().method()!=="POST")return route.continue();
    requests++;seen();await held;
    try{await route.fulfill({status:200,headers:{"Access-Control-Allow-Origin":"http://127.0.0.1:4173","Content-Type":"application/json"},
      body:JSON.stringify({status:"mock",message:"迟到响应绝不能显示",requestId:randomUUID(),aiGenerated:false,
        conversation:{id:planB.conversation.id,turns:2,expiresAt:Date.now()+900000}})});}catch{}
  };
  await p.route(pattern,delayed);
  await send(p,"学习英语");
  await observed;
  await p.getByRole("button",{name:"停止生成"}).click();
  await waitText(p,"已停止本次请求");
  release();
  await p.waitForTimeout(300);
  assert.equal(await p.getByText("迟到响应绝不能显示",{exact:true}).count(),0);
  assert.equal(requests,1);
  await p.unroute(pattern,delayed);
  await p.getByRole("button",{name:"新对话",exact:true}).click();
  await p.getByRole("heading",{name:"今天，想学点什么？"}).waitFor();
  const unavailable=async route=>{
    if(route.request().method()!=="POST")return route.continue();
    await route.fulfill({status:503,headers:{"Access-Control-Allow-Origin":"http://127.0.0.1:4173","Content-Type":"application/json"},body:JSON.stringify({detail:"unavailable"})});
  };
  await p.route(pattern,unavailable);
  await send(p,"如何复习英语");
  await waitText(p,"模拟服务暂不可用");
  await p.unroute(pattern,unavailable);
  await web.context.close();
  console.log("PASS stop, discard late response, new chat, unavailable fallback");
  console.log("AI04_BROWSER_OK");
} finally { await browser.close(); }
