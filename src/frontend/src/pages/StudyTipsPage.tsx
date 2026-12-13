import { cn } from "@/lib/utils";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, ChartNoAxesColumnIncreasing, Heart, ListChecks, PencilLine, Square } from "lucide-react";
import { api } from "../api/client";
import { assistantMockEnabled, assistantContextMode, assistantRequestId, AssistantError, chatAssistant, clearAssistantConversation } from "../api/assistantClient";
import { getToken } from "../lib/authToken";
import { useAuth } from "../hooks/useAuth";
import { getActiveAccount } from "../lib/account";
import { buildDashboardAnalytics } from "../lib/dashboardAnalytics";
import { getActiveTimer } from "../lib/timer";
import type { Page } from "../components/Layout";
import "./companion.css";

const topics = [
  "专注技巧",
  "记忆方法",
  "战胜拖延",
  "备考技巧",
  "笔记方法",
  "学习休息",
  "数学技巧",
  "阅读速度",
];

const tips: Record<string,string[]> = {
  专注技巧: [
      "专注的第一步，是远离干扰！把手机放到另一个房间，让学习时光闪闪发光 🐱",
      "试试「两分钟法则」——如果一件事不到两分钟就能做完，现在就做！未来的自己会感谢你的 🌸",
      "很多同学边听背景音乐边学习会更专注！试试 lo-fi 或自然白噪音 ✨",
      "记得眨眼！认真的时候我们常常忘了——眼睛也需要休息哦 🐾",
      "每次学习前设定一个小而具体的目标。不是「学数学」，而是「做完 5 道题」。你可以的！💕",
      "番茄钟是你的好朋友——专注 25 分钟，休息 5 分钟。连小猫咪打猎也要打盹呢！😸",
  ],
  记忆方法: [
      "间隔重复就像给大脑发小零食——学完 1 天、3 天、一周后各复习一次，知识就黏住了！🐱",
      "编点好玩的顺口溜！越离谱越容易记，大脑就爱新鲜感 🌈",
      "把知识教给别人（哪怕是讲给玩偶猫听！）是最好的学习方式之一 🌸",
      "把新知识和已知的东西联系起来，你的大脑就是一张温暖的记忆网 ✨",
      "动手写下来！手写能让大脑用不同的方式编码信息，记得更牢 🖊️",
      "睡够觉！记忆在你睡觉时才真正巩固——美容觉也是补脑觉！😴",
  ],
  战胜拖延: [
      "先从 5 分钟开始！5 分钟你什么都能做，一旦开始往往就会继续下去 🌸",
      "把大任务拆成小猫咪……我是说小碎片！「写论文」变成「写一句话」🐱",
      "犒赏绑定超好用——只在学习时才听你最喜欢的歌单 🎵",
      "失误时对自己温柔一点，谁都会拖延，随时都可以重新开始！💕",
      "试试「先吃青蛙」——先把最难的任务干掉，剩下的都轻松了 ✨",
      "把学习空间布置得温馨一点！一个舒服、光线好的角落让你更愿意开始 🕯️",
  ],
  备考技巧: [
      "至少提前一周开始复习——临时抱佛脚压力太大了，你的大脑值得更好的对待！🌸",
      "历年真题是你的秘密武器！它们告诉你到底会考什么 🐱",
      "制定学习计划并坚持执行——每天少量，胜过一夜猛补！✨",
      "用自测代替单纯重读笔记——主动回忆的效果好太多了 💕",
      "考试前一晚睡个好觉，休息好的大脑会感谢你！😴",
      "考试当天吃顿好早餐——大脑需要能量才能发挥最好 🍳",
  ],
  笔记方法: [
      "康奈尔笔记法就像和笔记对话——左边问题，右边笔记，底部总结 🌸",
      "多用颜色和涂鸦！可视化的笔记更好记，也更有趣 🎨",
      "别什么都抄——用自己的话抓住关键点，大脑最喜欢这样！🐱",
      "记完 24 小时内复习一遍笔记——记忆保持率大幅提升！✨",
      "思维导图是把相关想法串起来的好办法 💕",
      "笔记里留白！看起来更清爽，也方便以后补充 📝",
  ],
  学习休息: [
      "来一次真正的休息——不是刷手机！站起来、伸个懒腰、喝点水 🌸",
      "52/17 法则（学 52 分钟、休 17 分钟）是高效率人群推崇的节奏！✨",
      "休息时活动一下身体！哪怕走一小段路也能很好地重启大脑 🐱",
      "休息时别刷屏——那比休息还累。不如拉伸一下！💕",
      "休息时吃个健康小零食——大脑需要葡萄糖来继续运转！🍓",
      "休息时到户外或窗口待会儿——自然光是最神奇的情绪调节器！🌿",
  ],
  数学技巧: [
      "每天练几道题远胜于一次性狂刷——哪怕 10 道也能保持手感！🐱",
      "一定要写过程！它能帮你发现错误并从中学习 🌸",
      "理解公式背后的原理，而不只是死记——一切就豁然开朗了！✨",
      "Khan Academy 免费又好用，特别适合补知识漏洞 💕",
      "别跳过步骤，哪怕你觉得自己能心算——错误就藏在那里！🎯",
      "错题是最好的老师！温柔地分析错误，从中成长 🐾",
  ],
  阅读速度: [
      "试着用手指或铅笔当指针——它能让你的视线更稳定地扫读！🌸",
      "减少默读（心里逐字念出来），读得更快的同时还能理解 🐱",
      "先读每段的开头和结尾句来预览内容——真的超有用！✨",
      "积累词汇量能自然提速——每天学一个新词！💕",
      "坚持阅读！速度和任何技能一样，靠练出来 🐾",
      "阅读时排除干扰——专注时的速度总比走神时快 📖",
  ],
};
const keywordMap: Record<string, string> = {
  "专注": "专注技巧",
  "记忆": "记忆方法",
  "背诵": "记忆方法",
  "拖延": "战胜拖延",
  "考试": "备考技巧",
  "备考": "备考技巧",
  "笔记": "笔记方法",
  "休息": "学习休息",
  "数学": "数学技巧",
  "阅读": "阅读速度",
  focus: "专注技巧",
  distract: "专注技巧",
  concentrate: "专注技巧",
  memory: "记忆方法",
  remember: "记忆方法",
  forget: "记忆方法",
  procrastin: "战胜拖延",
  lazy: "战胜拖延",
  motivat: "战胜拖延",
  exam: "备考技巧",
  test: "备考技巧",
  quiz: "备考技巧",
  note: "笔记方法",
  notes: "笔记方法",
  break: "学习休息",
  rest: "学习休息",
  tired: "学习休息",
  math: "数学技巧",
  calculus: "数学技巧",
  algebra: "数学技巧",
  read: "阅读速度",
  speed: "阅读速度",
};


type TaskPreview = {id:number;title:string;plannedMinutes:number};
interface Message {
  id:number;
  type:"user"|"ai";
  text:string;
  recap?:{minutes:number;done:number;pending:number;week?:number;subjects?:{name:string|null;minutes:number}[];other?:number};
  mock?:boolean;
  tasks?:{rows:TaskPreview[];total:number};
  action?:{page:Page;label:string};
}
let msgId=0;
const portrait=`${import.meta.env.BASE_URL}desk/idle.webp`;
const welcomePortrait=`${import.meta.env.BASE_URL}desk/reach.webp`;
const starters = [
  { label: "帮我安排学习", short: "安排学习", hint: "一起挑一件待办吧。", Icon: ListChecks },
  { label: "看看今日进度", short: "今日进度", hint: "来看看今天的收获吧。", Icon: ChartNoAxesColumnIncreasing },
  { label: "给我一点鼓励", short: "鼓励一下", hint: "我在这里，给你加油！", Icon: Heart },
];
const encouragement=["不用一下子完成所有事，先做一件小事就好。","认真学习，也记得给自己留一点休息时间。"];
function pick(list:string[]){return list[Math.floor(Math.random()*list.length)];}
function getResponse(input:string):string {
  const lower=input.toLowerCase();
  if(/鼓励|加油|打气/.test(input))return pick(encouragement);
  const topic=topics.find(t=>lower.includes(t))??Object.entries(keywordMap).find(([word])=>lower.includes(word))?.[1];
  if(topic)return pick(tips[topic]);
  if(/^(你好|您好|嗨|哈喽|hi|hello)[！!。 ]*$/i.test(input))return "你好！今天想从哪件学习小事开始？";
  return "我目前只支持预设学习互动。可以问我今天学了多久、有哪些待办，或输入一个学习关键词。";
}
type Intent="recap"|"tasks"|"focus"|"local";
function getIntent(input:string):Intent {
  if(/今日复盘|今日学习小结|今日进度|今天.*(?:学了多久|学了多少|学习时长|学习进度|完成了多少)|今天的学习情况|看看.*学习进度|学习了多久/.test(input))return "recap";
  if(/待办|帮我安排学习|今天.*(?:任务|计划)|接下来学什么|学习安排/.test(input))return "tasks";
  if(/^(?:我想|我要|帮我)?(?:开始|继续|返回|进入)(?:专注|计时|专注计时)[吧！!。？?]*$/.test(input))return "focus";
  return "local";
}
function CompanionAvatar({className}:{className:string}){
  return <span aria-hidden="true" className={cn("sf-companion-avatar",className)}><img src={portrait} alt="" width={1024} height={1024}/></span>;
}
type Props={onNavigate:(page:Page)=>void;onStartTask:(id:number)=>void};
export default function StudyTipsPage(props:Props){
  const {token,username}=useAuth();
  return <StudyTipsSession key={JSON.stringify([username,token])} {...props}/>;
}
function StudyTipsSession({onNavigate,onStartTask}:Props){
  const [messages,setMessages]=useState<Message[]>([]);
  const [input,setInput]=useState("");
  const [busy,setBusy]=useState(false);
  const [hint, setHint] = useState("");
  const welcome = messages.length === 0;
  const request=useRef(0);
  const locked=useRef(false);
  const activeRequest=useRef<AbortController|null>(null);
  const conversation=useRef<string|null>(null);
  const taskBusy=useRef(false);
  const mountedToken=useRef(getToken());
  const messageListRef=useRef<HTMLDivElement>(null);
  const followLatest=useRef(true);
  const inputRef=useRef<HTMLInputElement>(null);
  const clearConversation=()=>{
    const id=conversation.current;
    conversation.current=null;
    if(id&&mountedToken.current)void clearAssistantConversation(id,mountedToken.current);
  };
  useEffect(()=>()=>{request.current++;locked.current=false;activeRequest.current?.abort();clearConversation();},[]);
  // Only the chat shell adapts to an actually reduced visual viewport.
  useEffect(()=>{
    const inputEl=inputRef.current;
    const shell=inputEl?.closest<HTMLElement>(".sf-shell.sf-chat");
    const viewport=window.visualViewport;
    if(!inputEl||!shell||!viewport)return;
    let baseline=viewport.height;
    const update=()=>{
      const focused=document.activeElement===inputEl;
      if(!focused)baseline=viewport.height;
      const keyboard=focused&&window.matchMedia("(max-width:767px)").matches&&baseline-viewport.height>110;
      if(keyboard){
        shell.dataset.companionKeyboard="true";
        shell.style.setProperty("--sf-companion-viewport",viewport.height+"px");
      }else{
        delete shell.dataset.companionKeyboard;
        shell.style.removeProperty("--sf-companion-viewport");
      }
    };
    const focus=()=>{baseline=Math.max(baseline,viewport.height);update();};
    inputEl.addEventListener("focus",focus);inputEl.addEventListener("blur",update);
    viewport.addEventListener("resize",update);
    window.addEventListener("resize",update);
    return ()=>{
      inputEl.removeEventListener("focus",focus);inputEl.removeEventListener("blur",update);
      viewport.removeEventListener("resize",update);window.removeEventListener("resize",update);
      delete shell.dataset.companionKeyboard;shell.style.removeProperty("--sf-companion-viewport");
    };
  },[]);

  useLayoutEffect(()=>{
    const list=messageListRef.current;
    if(list&&followLatest.current)list.scrollTop=messages.length?list.scrollHeight:0;
  },[messages,busy]);
  const trackScroll=()=>{
    const list=messageListRef.current;
    if(list)followLatest.current=list.scrollHeight-list.scrollTop-list.clientHeight<72;
  };
  const append=(message:Omit<Message,"id"|"type">)=>{
    setMessages(prev=>[...prev,{id:msgId++,type:"ai",...message}]);
  };
  const resetConversation=(stopped=false)=>{
    request.current++;locked.current=false;activeRequest.current?.abort();activeRequest.current=null;
    clearConversation();setBusy(false);followLatest.current=true;
    if(stopped){append({text:"已停止本次请求；已提交的请求可能计入额度。下一次将开启新对话。"});}
    else{setMessages([]);setInput("");setHint("");}
  };
  async function ask(raw:string, fromShortcut=false){
    const question=raw.trim();
    if(!question||locked.current)return;
    followLatest.current=true;
    setHint("");
    if (!fromShortcut) setInput("");
    setMessages(prev=>[...prev,{id:msgId++,type:"user",text:question}]);
    const originalIntent=getIntent(question);
    const mode=assistantMockEnabled?assistantContextMode(question):"none";
    const intent=assistantMockEnabled
      ? originalIntent==="focus"?"focus":mode==="plan"?"tasks":mode==="recap"?"recap":"local"
      : originalIntent;
    if(intent==="focus"){
      const active=getActiveTimer();
      append({text:active?"你还有一项计时正在进行，可以返回继续。":"准备好了就开始专注吧。",action:{page:active==="task"?"plan":"focus",label:active?"返回计时":"进入专注"}});
      return;
    }
    if(!assistantMockEnabled&&intent==="local"){append({text:getResponse(question)});return;}
    const owner=getActiveAccount(), token=getToken();
    if(!owner||!token){append({text:"请登录后继续。"});return;}
    const id=++request.current;
    const isCurrent=()=>request.current===id&&getActiveAccount()===owner&&getToken()===token;
    locked.current=true;setBusy(true);
    let degraded=false;
    try{
      if(assistantMockEnabled){
        const controller=new AbortController();
        activeRequest.current=controller;
        const timeout=window.setTimeout(()=>controller.abort(),15000);
        try{
          const cid=conversation.current;
          const result=await chatAssistant({message:question,clientRequestId:assistantRequestId(),contextMode:mode,
            ...(cid?{conversationId:cid}:{startConversation:true})},token,controller.signal);
          if(!isCurrent())return;
          conversation.current=result.conversation!.id;
          const c=result.context;
          if(c?.mode==="plan"){
            append({text:result.message,mock:true,tasks:{total:c.pending,rows:c.tasks}});
          }else if(c?.mode==="recap"){
            append({text:result.message,mock:true,recap:{minutes:c.todayMinutes,done:c.completedToday,pending:c.pending,
              week:c.weekMinutes,subjects:c.subjects,other:c.otherMinutes}});
          }else append({text:result.message,mock:true});
          return;
        }catch(error){
          if(!isCurrent())return;
          if(error instanceof AssistantError && (error.status===401||error.status===499))return;
          if(error instanceof AssistantError && error.status===403){
            append({text:"学习搭子目前仅支持获准的学习场景，且不能处理敏感信息或代做完整项目。"});return;
          }
          if(error instanceof AssistantError && error.status===409){
            clearConversation();append({text:"短期对话已失效，请重新提问以开启新对话。"});return;
          }
          // No model retry, no paid fallback. If a request may have reached the
          // server, abandon its context so an invisible turn cannot be reused.
          clearConversation();degraded=true;
        }finally{
          window.clearTimeout(timeout);
          if(activeRequest.current===controller)activeRequest.current=null;
        }
      }
      const prefix=degraded?"模拟服务暂不可用，已切换本地功能。":"";
      if(intent==="local"){
        if(isCurrent())append({text:prefix+getResponse(question)});return;
      }
      if(intent==="tasks"){
        const rows=(await api.getTasks("todo")).filter(t=>t.status==="todo");
        if(!isCurrent())return;
        append({text:prefix+(rows.length?"先选一项适合现在开始的任务。下面是你的实际待办，时长来自原计划。":"目前没有待办任务，可以先在学习计划中添加一项。"),tasks:{total:rows.length,rows:rows.slice(0,5).map(({id,title,plannedMinutes})=>({id,title,plannedMinutes}))}});
      }else{
        const [sessions,tasks]=await Promise.all([api.getSessions(),api.getTasks()]);
        if(!isCurrent())return;
        const result=buildDashboardAnalytics(sessions,tasks,[],Date.now());
        append({text:prefix+"今日学习小结（北京时间）",recap:{minutes:result.todayMinutes,done:result.plan.done,pending:tasks.filter(t=>t.status==="todo").length}});
      }
    }catch{
      if(isCurrent())append({text:"学习数据暂时读取失败，可以稍后再问一次。"});
    }finally{
      if(request.current===id){locked.current=false;setBusy(false);}
    }
  }
  // Keep the keyboard open so blur cannot move a button mid-tap.
  const keepInputFocus = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (document.activeElement === inputRef.current) e.preventDefault();
  };
  const handleSubmit=(e:React.FormEvent)=>{e.preventDefault();void ask(input);};
  const startTask=async(id:number)=>{
    if(taskBusy.current)return;
    const owner=getActiveAccount(),token=getToken(),generation=request.current;
    if(!owner||!token)return;
    const current=()=>getActiveAccount()===owner&&getToken()===token&&request.current===generation;
    const active=getActiveTimer();
    if(active){append({text:"已有计时正在进行，请先结束它。",action:{page:active==="task"?"plan":"focus",label:"返回计时"}});return;}
    taskBusy.current=true;
    try{
      const tasks=await api.getTasks("todo");
      if(!current())return;
      if(!tasks.some(t=>t.id===id&&t.status==="todo")){append({text:"该任务已完成或删除，请查看最新待办。",action:{page:"plan",label:"查看学习计划"}});return;}
      if(getActiveTimer()){append({text:"已有计时正在进行，请先结束它。"});return;}
      onStartTask(id);
    }catch{if(current())append({text:"暂时无法核对任务，请稍后重试。"});}
    finally{taskBusy.current=false;}
  };
  return <div className="sf-companion flex-1 min-h-0 flex flex-col" data-ocid="study_tips.page" data-assistant-mock={assistantMockEnabled}>
    <header className="sf-chat-band sf-chat-header shrink-0 sf-companion-header">
      <div className="sf-page-container sf-chat-inner sf-companion-heading">
        <h1 className="page-title">学习搭子</h1>
        {!welcome && (
          <button className="sf-companion-reset" type="button" aria-label="新对话" disabled={busy&&!assistantMockEnabled}
            onClick={() => resetConversation()}>
            <PencilLine size={16}/>新对话
          </button>
        )}
      </div>
    </header>
    <div className="sf-chat-band sf-companion-body">
      <div className="sf-page-container sf-chat-inner sf-companion-workspace">
        <section className="sf-companion-chat" data-welcome={welcome} aria-label="搭子对话">
          <div ref={messageListRef} onScroll={trackScroll} className="sf-companion-scroll" data-ocid="study_tips.chat"
            tabIndex={welcome ? -1 : 0} aria-label={welcome ? "学习搭子欢迎页" : "对话消息，向上滚动查看历史"}>
            {welcome ? <div className="sf-companion-welcome">
              <div className="sf-companion-art-stage">
                <span className="sf-companion-greeting">{hint || "我们先从一件小事开始吧。"}</span>
                <img src={welcomePortrait} alt="StudyFlow 小水獭学伴" width={640} height={640}/>
              </div>
              <h2>今天，想学点什么？</h2>
            </div>:<div className="sf-companion-conversation">
              <div role="log" aria-live="polite" className="sf-companion-messages">
                {messages.map(msg=><div key={msg.id} className={cn("sf-companion-message",msg.type==="user"?"is-user":"is-companion")} data-ocid={`study_tips.${msg.type}.item.${msg.id}`}>
                  {msg.type==="ai"&&<CompanionAvatar className="sf-companion-message-avatar"/>}
                  <div className="sf-companion-message-content">
                    <span className="sr-only">{msg.type==="ai"?"小水獭学伴":"我"}</span>
                    {msg.mock&&<span className="sf-companion-mock-label">模拟联调 · 非真实 AI</span>}
                    {msg.recap?<div className="sf-companion-recap"><div className="sf-companion-recap-heading"><ChartNoAxesColumnIncreasing size={18}/><strong>今日学习小结</strong><span>北京时间</span></div>
                      <div className="sf-companion-recap-metrics"><div><strong>{msg.recap.minutes}</strong><span>学习分钟</span></div><div><strong>{msg.recap.done}</strong><span>{msg.mock?"今日完成":"完成任务"}</span></div><div><strong>{msg.recap.pending}</strong><span>待办任务</span></div></div>
                      <p>{msg.mock?msg.text:msg.text.startsWith("模拟服务")?msg.text:msg.recap.minutes===0?"今天暂时没有有效学习记录。":"每一次记录，都是今天的积累。"}</p>
                      {msg.recap.week!==undefined&&<p>近七日累计 {msg.recap.week} 分钟{msg.recap.subjects?.length?(" · "+msg.recap.subjects.map(s=>(s.name??"未分科")+" "+s.minutes+" 分钟").join("、")):""}{msg.recap.other?(" · 其余 "+msg.recap.other+" 分钟"):""}</p>}<button type="button" onClick={()=>onNavigate("history")}>查看学习记录 <ArrowRight size={15}/></button>
                    </div>:<div className="sf-companion-bubble"><p>{msg.text}</p>
                      {msg.tasks&&<div className="sf-companion-task-card"><div className="sf-companion-task-count">当前待办 · {msg.tasks.total} 项</div>
                        {msg.tasks.rows.map(t=><div className="sf-companion-task-row" key={t.id}><span><strong>{t.title}</strong><small>{t.plannedMinutes} 分钟</small></span><button type="button" onClick={()=>startTask(t.id)}>开始 <ArrowRight size={14}/></button></div>)}
                        <button className="sf-companion-inline-link" type="button" onClick={()=>onNavigate("plan")}>{msg.tasks.total?"查看全部待办":"添加学习计划"} <ArrowRight size={15}/></button>
                      </div>}
                      {msg.action&&<button className="sf-companion-inline-link" type="button" onClick={()=>onNavigate(msg.action!.page)}>{msg.action.label} <ArrowRight size={15}/></button>}
                    </div>}
                  </div>
                </div>)}
                {busy&&<div className="sf-companion-message is-companion"><CompanionAvatar className="sf-companion-message-avatar"/><div className="sf-companion-message-content"><div className="sf-companion-bubble" role="status">{assistantMockEnabled?"正在处理学习请求…":"正在读取你的学习数据…"}</div></div></div>}
              </div>
            </div>}
          </div>
          <div className="sf-companion-composer shrink-0">
            <form onSubmit={handleSubmit} className="sf-companion-form" data-ocid="study_tips.input.panel">
              <input ref={inputRef} value={input} onChange={e=>setInput(e.target.value)} aria-label="给学习搭子发消息" placeholder="和小水獭聊聊你的学习…" maxLength={600} data-ocid="study_tips.input"/>
              <div className="sf-companion-note">
                <span>{assistantMockEnabled?"模拟联调":"本地陪伴中"}</span>{assistantMockEnabled?"学习计划/复盘按需读取数据":"预设互动"}
              </div>
              {assistantMockEnabled&&busy?<button type="button" aria-label="停止生成" onPointerDown={keepInputFocus} onClick={()=>resetConversation(true)}><Square size={18}/></button>:
              <button type="submit" disabled={!input.trim() || busy} aria-label="发送消息"
                data-ocid="study_tips.submit_button"
                onPointerDown={keepInputFocus}>
                <ArrowUp size={20}/>
              </button>}
            </form>
            <div className="sf-companion-starters">
              {starters.map(({ label, short, hint, Icon }) => (
                <button type="button" key={label} aria-label={label} disabled={busy}
                  onPointerDown={keepInputFocus}
                  onPointerEnter={e => { if (welcome && e.pointerType === "mouse") setHint(hint); }}
                  onPointerLeave={() => setHint("")}
                  onFocus={() => { if (welcome) setHint(hint); }} onBlur={() => setHint("")}
                  onClick={() => void ask(label, true)}>
                  <Icon size={18} aria-hidden="true"/>
                  <span>{label}</span><span>{short}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>;
}
