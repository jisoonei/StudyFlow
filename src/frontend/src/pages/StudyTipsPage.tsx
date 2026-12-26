import { interpret, report } from "../lib/companion/conversation";
import { guide, validStudy, readRequest, type Guide, type Study } from "../lib/companion/studyGuide";
import { loadReminders, nextReminder } from "../lib/reminders";
import { loadCountdowns, daysLeft } from "../lib/countdowns";
import { isReplacement } from "../lib/companion/coach";
import { snapshot } from "../lib/timerRecovery";
import { createEnabled, explicit, hasPending, submit } from "../lib/companion/create";
import { useQueryClient } from "@tanstack/react-query";
import { companionActionsEnabled as actionsEnabled } from "../lib/reminderWrite";
import { command, reminderPreview, perform, type Receipt } from "../lib/companion/actions";
import { toast } from "sonner";
import type { Prefill } from "../lib/companion/parse";
import { current, resolve, sameTask, type Context, type Preview } from "../lib/companion/resolve";
import { getToken } from "../lib/authToken";
import { cn } from "@/lib/utils";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUp, ChartNoAxesColumnIncreasing, Heart, ListChecks, PencilLine } from "lucide-react";
import {chatSync,queryFor} from "../lib/chatSync";
import { api, request as http, USE_MOCK } from "../api/client";
import { earlier, readThreads, storeThread, LIMIT, PAGE } from "../lib/companion/history";
import { accountScopedKey, getActiveAccount } from "../lib/account";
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


const localEnabled = import.meta.env.VITE_COMPANION_LOCAL === "true";
const insightsEnabled = localEnabled && import.meta.env.VITE_COMPANION_INSIGHTS === "true";
interface Message {
  guide?:Guide;
  retry?:Receipt["retry"];
  id:number;
  type:"user"|"ai";
  text:string;
  recap?:{minutes:number;done:number;pending:number;note?:string};
  draft?:Prefill;
  tasks?:{rows:Preview[];total:number;caption?:string};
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
  return "我还没听懂这次的目标。是想拆解一个学习内容、从待办里选一项，还是看看今天的进度？";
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
type Props={onPrefill:(draft:Prefill)=>void;onNavigate:(page:Page)=>void;onStartTask:(id:number)=>void};
export default function StudyTipsPage({onNavigate,onStartTask,onPrefill}:Props){
  const studying = useRef<Study | undefined>(undefined);
  const context = useRef<Context | undefined>(undefined);
  // Failed reads can only resume a replacement, never a click or a start command.
  const retryPlan = useRef<Context | undefined>(undefined);
  const latest = useRef(0);
  const composing = useRef(false);
  const checkIn = useRef(0);
  const [messages,setMessages]=useState<Message[]>([]);
  const [archiveKey] = useState(()=>accountScopedKey("studyflow:chat:v1"));
  const [saveHistory,setSaveHistory]=useState(()=>{
    try {return !!archiveKey && localStorage.getItem(archiveKey+":off")!=="1";} catch{return false;}
  });
  const [shown,setShown]=useState(0);
  const [pull,setPull]=useState(false);
  const startY=useRef<number|null>(null);
  const wheelAt=useRef(-Infinity);
  const [confirmClear,setConfirmClear]=useState(false);
  const [thread,setThread] = useState("");
  const [,refresh]=useState(0);
  const ownerKey=getActiveAccount(), auth=getToken();
  const cloud=useMemo(()=>{
    if(!archiveKey||!saveHistory||!ownerKey||!auth||USE_MOCK)return;
    const key=archiveKey+":pending";
    const valid=()=>getActiveAccount()===ownerKey&&getToken()===auth&&localStorage.getItem(archiveKey+":off")!=="1";
    let verified=false;
    return chatSync({
      get:()=>JSON.parse(localStorage.getItem(key)||"null"),
      put:p=>localStorage.setItem(key,JSON.stringify(p)),
      show:(items,reset)=>{
        if(!valid())return;
        // v1 entries were explicitly local. Keep them on this device only.
        const legacyKey=archiveKey+":legacy";
        const legacy=reset?[]:readThreads(legacyKey);
        if(reset)localStorage.removeItem(legacyKey);
        localStorage.setItem(archiveKey,JSON.stringify([...items,...legacy.filter(t=>!items.some(x=>x.id===t.id))]));
        localStorage.setItem(archiveKey,JSON.stringify(readThreads(archiveKey)));
        if(reset){locked.current=false;setBusy(false);openThread()}
        refresh(n=>n+1);
      },
      async call(method,suffix,data){
        if(!valid())throw Error();
        if(!verified)verified=(await api.me()).username===ownerKey;
        if(!verified||!valid())throw Error();
        return http("/v1/chat/history"+suffix,{method,body:JSON.stringify(data)});
      }
    });
  },[archiveKey,ownerKey,auth,saveHistory]);
  useEffect(()=>{
    if(!cloud)return;
    if(archiveKey&&!localStorage.getItem(archiveKey+":pending")&&!localStorage.getItem(archiveKey+":legacy"))
      localStorage.setItem(archiveKey+":legacy",JSON.stringify(readThreads(archiveKey)));
    void cloud.sync();
    window.addEventListener("online",cloud.sync);
    const timer=setInterval(cloud.sync,60000);
    return ()=>{clearInterval(timer);window.removeEventListener("online",cloud.sync)};
  },[cloud,archiveKey]);

  useEffect(()=>{
    if (!saveHistory || !archiveKey || !messages.length || archiveKey!==accountScopedKey("studyflow:chat:v1")) return;
    const id=thread || Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
    if (!thread) setThread(id);
    try {
      storeThread(archiveKey,id,messages.slice(-LIMIT).map(({type,text,tasks,recap})=>({
        type,text:[text,recap && ("今日 "+recap.minutes+" 分钟，完成 "+recap.done+" 项，待办 "+recap.pending+" 项"),
          tasks?.rows.map(t=>t.title+" · "+t.plannedMinutes+" 分钟").join("、")].filter(Boolean).join(" ").slice(0,1500)
      })));
      const active=readThreads(archiveKey)[0];
      if(active)cloud?.save(active);
    } catch {toast.error("本机空间不足，对话未保存。",{id:"chat-storage"});}
  },[archiveKey,thread,messages,saveHistory]);
  function openThread(){
    if (locked.current) return;
    request.current++;
    followLatest.current=true;
    studying.current=undefined;
    context.current=undefined;
    retryPlan.current=undefined;
    latest.current=0;
    checkIn.current=0;
    setInput(""); setHint(""); setThread(""); setMessages([]);
    setShown(0); setConfirmClear(false); setPull(false);
  }
  const past=earlier(archiveKey,thread,Math.min(shown,Math.max(0,LIMIT-messages.length)));
  const [input,setInput]=useState("");
  const [busy,setBusy]=useState(false);
  const [hint, setHint] = useState("");
  const welcome = messages.length === 0 && !past.length;
  const queryClient=useQueryClient();
  const request=useRef(0);
  const locked=useRef(false);
  const messageListRef=useRef<HTMLDivElement>(null);
  const followLatest=useRef(true);
  const inputRef=useRef<HTMLInputElement>(null);
  useEffect(()=>()=>{request.current++;locked.current=false;},[]);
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
  function loadPast(){
    if(!saveHistory || locked.current || !archiveKey || archiveKey!==accountScopedKey("studyflow:chat:v1"))return;
    const next=earlier(archiveKey,thread,Math.min(shown+PAGE,Math.max(0,LIMIT-messages.length)));
    if(next.length<=past.length){
      toast.info(past.length?"已到最早的消息":"暂无更早消息",{id:"chat-start",duration:1200});
      return;
    }
    followLatest.current=false;
    setShown(next.length);
  }
  useLayoutEffect(()=>{
    if(shown && messageListRef.current) messageListRef.current.scrollTop=0;
  },[shown]);
  const trackScroll=()=>{
    const list=messageListRef.current;
    if(list)followLatest.current=list.scrollHeight-list.scrollTop-list.clientHeight<72;
  };
  const append=(message:Omit<Message,"id"|"type">)=>{
    setMessages(prev=>[...prev,{id:++msgId,type:"ai",...message}]);
  };
  function showReceipt(receipt:Receipt){
    if (receipt.navigate) {
      toast.success(receipt.text);
      return onNavigate(receipt.navigate);
    }
    append({text:receipt.text,action:receipt.page ? {page:receipt.page,label:"返回计时"} : undefined});
  }
  useEffect(()=>{
    const owner=getActiveAccount();
    if(createEnabled && owner && hasPending(owner)) void askLocal("核对上次创建");
  },[]);
  async function askLocal(question:string,retry?:Receipt["retry"]){
    const owner = getActiveAccount();
    if (!owner) return append({text:"请登录后继续。"});
    const token = getToken();
    const id = ++request.current;
    const valid = () => id === request.current && owner === getActiveAccount() && token === getToken();
    const now = new Date();
    const replacing = insightsEnabled && isReplacement(question);
    const previous = current(context.current ?? (replacing ? retryPlan.current : undefined),owner,+now);
    retryPlan.current = undefined;
    context.current = undefined;
    latest.current = 0;
    locked.current = true;
    setBusy(true);
    try {
      const priorStudy=validStudy(studying.current,owner,+now);
      studying.current=undefined;
      const continuing=checkIn.current>Date.now();
      checkIn.current=0;
      if (/^(?:我)?(?:今天|现在|有点|真的|好)?(?:不想学了?|学不进去|好累啊?|没动力|不知道学什么)[啊呀了。！!]*$/.test(question)) {
        checkIn.current=Date.now()+900000;
        return append({text:"先不急着订计划。你现在是有点累，还是不知道从哪开始？"});
      }
      if (continuing && /^(?:我|就是|有点|太|好|很)*(?:累|困|没精神|没力气)[了啊呀。！!]*$/.test(question))
        return append({text:"那就先歇一会儿。回来以后只做一小步，比如翻到上次停下的那页。想试试的话，告诉我你有几分钟。"});
      if (continuing && /^(?:我|就是)?(?:不知道从哪(?:里)?开始|不知道怎么开始|不知道先学什么|后者)[。！!]*$/.test(question))
        return append({text:"我们先挑一件小事。你现在有多少时间？可以说“我有 15 分钟，帮我安排一项”，我会从待办里挑。"});
      const intent=interpret(question,owner,+now,priorStudy);
      if(intent?.kind==="time"){
        const records=await api.getSessions();
        if(!valid())return;
        return append({text:report(records,intent.windows,+now),action:{page:"history",label:"查看学习记录"}});
      }
      if(intent?.kind==="budget") question="我有"+intent.minutes+"分钟帮我安排一项";
      const plain=question.trim().replace(/[。！？!?]+$/,"");
      if (intent?.kind==="agenda" || /^(?:我|我的|看看|查询|查一下|下次|下一个|最近|还有|有哪些|的){0,4}(?:学习提醒|提醒)(?:是什么|有哪些|是几点|在几点|还有多久)?$/.test(plain)) {
        const next=nextReminder(loadReminders(),+now);
        return append({text:next?(next.r.pendingAt!=null?"待确认":"下一条")+"提醒 · "+next.r.title+" · "+new Date(next.at).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"}):"本机没有待处理的学习提醒。",action:{page:"reminders",label:"查看学习提醒"}});
      }
      if (/^(?:看看|我的|最近的|下次|下个|最近|还有|有哪些){0,4}(?:考试倒计时|考试倒数|倒数日|考试还有几天|距离考试还有多久)$/.test(plain)) {
        const next=loadCountdowns().map(e=>({...e,days:daysLeft(e.date)})).filter(e=>e.days>=0).sort((a,b)=>a.days-b.days)[0];
        return append({text:next?next.name+(next.days?"还有 "+next.days+" 天。":"就在今天。"):"本机还没有即将到来的倒数日。",action:{page:"reminders",label:"查看倒数日"}});
      }
      const advised=intent?.kind==="answer"?intent.answer:guide(question,owner,+now,priorStudy);
      if (advised) {
        studying.current=advised.state;
        const id=++msgId;
        latest.current=id;
        setMessages(prev=>[...prev,{type:"ai",id,text:advised.text,guide:advised}]);
        return;
      }
      if (priorStudy?.minutes && /^(?:帮我|给我)?(?:加入计划|加到计划|设为待办|添加到待办|添加待办)$/.test(plain))
        question="新建待办"+priorStudy.title+" "+priorStudy.minutes+"分钟";
      else if (priorStudy?.minutes && /^(?:现在|直接)?(?:去专注|开始|开始吧|开始专注|开始计时)$/.test(plain))
        return getActiveTimer()?append({text:"已有计时，请先回到原计时页面。",action:{page:getActiveTimer()==="task"?"plan":"focus",label:"回到计时"}}):onPrefill({kind:"focus",minutes:priorStudy.minutes});
      else question=readRequest(question);
      if (previous?.draft && /^(怎么学|怎么安排|具体怎么做|怎么背|帮我拆一下|怎么分配时间)[？?。]?$/.test(question)) {
        const draft=previous.draft;
        const n=draft.minutes;
        context.current={...previous,turns:previous.turns+1};
        const part=n && Math.max(1,Math.floor(n/4));
        const vocab=/单词|词汇/.test(draft.title);
        const steps=n && part && n>=4
          ? (vocab ? "先用"+part+"分钟遮住释义自测，再用"+(n-2*part)+"分钟把错词放进例句，最后"+part+"分钟打乱顺序再测一次。"
            : "先用"+part+"分钟列出目标，再用"+(n-2*part)+"分钟集中练习，最后"+part+"分钟合上资料回忆要点。")
          : "先试一小步，做完再回想哪里卡住了。";
        const messageId=++msgId;
        latest.current=messageId;
        setMessages(prev=>[...prev,{type:"ai",id:messageId,text:"「"+draft.title+"」"+steps+(n?"也可以说“改成 15 分钟”。":"你打算学多久？"),draft:n?{...draft,minutes:n}:undefined}]);
        return;
      }
      if (previous?.draft?.minutes && /^(确认|确认添加|好的|就这样|保存|添加吧)[。！!]?$/.test(question)) {
        const draft=previous.draft;
        append({text:"已带到计划页，请点「添加」保存。"});
        return onPrefill({...draft,minutes:previous.draft.minutes});
      }
      if (createEnabled && question==="继续启动刚才的任务") {
        if (!previous?.fromCreation || previous.choices?.length!==1)
          return append({text:"没有可继续的创建结果，请先查看待办。"});
        question="开始第1个";
      }
      const recovery=createEnabled && (retry || question==="核对上次创建" || question==="已核对并放弃重试");
      const reply = recovery ? undefined : await resolve(question,now,previous,api,getActiveTimer(),
        insightsEnabled ? {clock:Date.now,timer:()=>snapshot(owner)} : undefined);
      if (!valid()) return;
      const task=reply?.draft?.kind==="task" ? reply.draft : undefined;
      if (recovery || (createEnabled && task && explicit(question,task))) {
        const result=await submit(owner,valid,retry?.draft??task,retry?.id,question==="已核对并放弃重试");
        if (!valid()) return;
        void queryClient.invalidateQueries({queryKey:[owner,"tasks"]});
        if(result?.navigate)return showReceipt(result);
        if(result){
          context.current={owner,at:+now,turns:0,choices:result.tasks?.rows,fromCreation:!!result.tasks};
          const messageId=++msgId;
          latest.current=messageId;
          setMessages(prev=>[...prev,{id:messageId,type:"ai",text:result.text,tasks:result.tasks,
            retry:result.retry,action:result.page?{page:result.page,label:"查看计划"}:undefined}]);
          return;
        }
        if(recovery)return append({text:"暂时无法核对，请先查看待办。"});
      }
      if (!reply) {
        const text=getResponse(question);
        if (!text.startsWith("我还没听懂")) return append({text});
        const id=++msgId;
        latest.current=id;
        setMessages(prev=>[...prev,{type:"ai",id,text,guide:{text,prompts:["怎么学英语","有哪些待办","今日复盘"]}}]);
        return;
      }
      const action = actionsEnabled && command(question, now, reply);
      if (action) {
        if (action.kind==="reminder") append({text:reminderPreview(action)});
        const receipt = await perform(action, owner, () => valid() &&
          (action.kind!=="existing" || !previous?.choices || !!current(previous,owner,Date.now())));
        if (valid()) showReceipt(receipt);
        return;
      }
      const editing = previous?.draft && reply.pending?.title===previous.draft.title;
      if (editing && previous.turns >= 5) {
        return append({text:"草稿已到对话轮数上限，请重新告诉我完整的任务名和时长。"});
      }
      const continuation = previous && (editing || reply.plan?.skipped.length);
      context.current = {owner, at:continuation ? previous.at : +now, turns:continuation ? previous.turns+1 : 0, plan:reply.plan,
        draft:reply.pending, choices:reply.tasks?.rows};
      const page = reply.page;
      const label = page==="history" ? "查看学习记录" : page==="plan" ? "查看计划" : "进入专注";
      const messageId = ++msgId;
      latest.current = messageId;
      setMessages(prev=>[...prev,{id:messageId,type:"ai",text:reply.text,draft:reply.draft,
        tasks:reply.tasks, recap:reply.recap, action:page ? {page,label} : undefined}]);
    } catch {
      if (valid() && replacing && previous?.plan && current(previous,owner,Date.now())) {
        retryPlan.current = previous;
        return append({text:"待办读取失败，未启动计时。网络恢复后，再说一次刚才的换项要求。"});
      }
      if (valid()) append({text:"学习数据暂时读取失败，没有执行操作。请稍后再试。"});
    } finally {
      if (request.current===id) {locked.current=false;setBusy(false);}
    }
  }

  function validCard(id:number) {
    if (locked.current) return false;
    if (id===latest.current && current(context.current,getActiveAccount() ?? "",Date.now())) return true;
    append({text:"这张卡片已过期，请重新说明需求。"});
    return false;
  }

  async function selectTask(message:Message, task:Preview) {
    if (!localEnabled) return startTask(task.id);
    if (!validCard(message.id)) return;
    const owner=getActiveAccount(), token=getToken(), id=++request.current;
    locked.current=true;
    setBusy(true);
    try {
      const rows=await api.getTasks("todo");
      if (id!==request.current || owner!==getActiveAccount() || token!==getToken()) return;
      if (!current(context.current,owner ?? "",Date.now()) || !rows.some(t=>sameTask(task,t)))
        return append({text:"这项待办已经变化，请重新查看待办。"});
      latest.current=0;
      if (actionsEnabled && owner) {
        const valid=()=>id===request.current && owner===getActiveAccount() && token===getToken();
        const receipt=await perform({kind:"existing",id:task.id},owner,
          ()=>valid() && !!current(context.current,owner,Date.now()));
        if(valid()) showReceipt(receipt);
      } else startTask(task.id);
    } catch {
      if (request.current===id && owner===getActiveAccount() && token===getToken())
        append({text:"暂时无法核对待办，未启动计时。"});
    } finally {
      if (request.current===id) {locked.current=false;setBusy(false);}
    }
  }
  async function ask(raw:string, fromShortcut=false){
    const question=raw.trim();
    if(!question||locked.current)return;
    followLatest.current=true;
    setHint("");
    if (!fromShortcut) setInput("");
    setMessages(prev=>[...prev,{id:++msgId,type:"user",text:question}]);
    const previous=messages.slice().reverse().find(m=>m.type==="user")?.text||"";
    if(!USE_MOCK && queryFor(question,previous)){
      const seq=++request.current;
      locked.current=true;setBusy(true);
      const answer=await http<{answer:string|null}>("/v1/chat/assist",{
        method:"POST",body:JSON.stringify({question:question.slice(0,500),previous:previous.slice(0,500)})
      }).catch(()=>null);
      if(seq!==request.current||auth!==getToken()||ownerKey!==getActiveAccount())return;
      locked.current=false;setBusy(false);
      if(answer?.answer)return append({text:answer.answer,action:{page:"history",label:"专注明细"}});
    }
    if (localEnabled) return askLocal(question);
    const intent=getIntent(question);
    if(intent==="local"){append({text:getResponse(question)});return;}
    if(intent==="focus"){
      const active=getActiveTimer();
      append({text:active?"你还有一项计时正在进行，可以返回继续。":"准备好了就开始专注吧。",action:{page:active==="task"?"plan":"focus",label:active?"返回计时":"进入专注"}});
      return;
    }
    const owner=getActiveAccount();
    if(!owner){append({text:"请登录后查看你的学习数据。"});return;}
    const id=++request.current;
    const isCurrent=()=>request.current===id&&getActiveAccount()===owner;
    locked.current=true;setBusy(true);
    try{
      if(intent==="tasks"){
        const rows=(await api.getTasks("todo")).filter(t=>t.status==="todo");
        if(!isCurrent())return;
        append({text:rows.length?"先选一项适合现在开始的任务。下面是你的实际待办，时长来自原计划。":"目前没有待办任务，可以先在专注页添加一项。",tasks:{total:rows.length,rows:rows.slice(0,5).map(({id,title,plannedMinutes})=>({id,title,plannedMinutes}))}});
      }else{
        const [sessions,tasks]=await Promise.all([api.getSessions(),api.getTasks()]);
        if(!isCurrent())return;
        const result=buildDashboardAnalytics(sessions,tasks,[],Date.now());
        append({text:"今日学习小结（北京时间）",recap:{minutes:result.todayMinutes,done:result.plan.done,pending:tasks.filter(t=>t.status==="todo").length}});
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
  const handleSubmit=(e:React.FormEvent)=>{e.preventDefault();if(!composing.current)void ask(input);};
  const startTask=(id:number)=>{
    const active=getActiveTimer();
    if(active){append({text:"已有计时正在进行，请先结束它。",action:{page:active==="task"?"plan":"focus",label:"返回计时"}});return;}
    onStartTask(id);
  };
  return <div className="sf-companion flex-1 min-h-0 flex flex-col" data-ocid="study_tips.page">
    <header className="sf-chat-band sf-chat-header shrink-0 sf-companion-header">
      <div className="sf-page-container sf-chat-inner sf-companion-heading">
        <h1 className="page-title">学习搭子</h1>
        <button className="sf-companion-reset" type="button" aria-label="新对话" disabled={busy}
          onClick={()=>openThread()}><PencilLine size={16}/>新对话</button>
      </div>
    </header>
    <div className="sf-chat-band sf-companion-body">
      <div className="sf-page-container sf-chat-inner sf-companion-workspace">
        <section className="sf-companion-chat" data-welcome={welcome} aria-label="搭子对话">
          <div ref={messageListRef} onScroll={trackScroll}
            onTouchStart={e=>{startY.current=e.touches.length===1 && e.currentTarget.scrollTop<=0 ? e.touches[0].clientY : null;}}
            onTouchMove={e=>{if(e.touches.length!==1)startY.current=null;
              setPull(startY.current!==null && e.currentTarget.scrollTop<=0 && e.touches[0].clientY-startY.current>=52);}}
            onTouchCancel={()=>{startY.current=null;setPull(false);}}
            onTouchEnd={e=>{
              if(startY.current!==null && e.currentTarget.scrollTop<=0 && e.changedTouches[0].clientY-startY.current>=52)loadPast();
              startY.current=null;setPull(false);
            }}
            onWheel={e=>{const now=performance.now();const first=now-wheelAt.current>350;wheelAt.current=now;
              if(first && e.deltaY<0 && e.currentTarget.scrollTop<=0)loadPast();}}
            onKeyDown={e=>{if(e.target===e.currentTarget && e.key==="PageUp" && !e.repeat && e.currentTarget.scrollTop<=0)loadPast();}} className="sf-companion-scroll" data-ocid="study_tips.chat"
            tabIndex={0} aria-label="对话消息，顶部下拉或按 PageUp 查看更早消息">
            {pull&&<div role="status" className="sf-pull-note">松开查看更早消息</div>}
            {welcome ? <div className="sf-companion-welcome">
              <div className="sf-companion-art-stage">
                <span className="sf-companion-greeting">{hint || "试试说「我想学英语半小时」"}</span>
                <img src={welcomePortrait} alt="StudyFlow 小水獭学伴" width={640} height={640}/>
              </div>
              <h2>今天，想学点什么？</h2>
            </div>:<div className="sf-companion-conversation">
              <div role="log" aria-live="polite" className="sf-companion-messages">
                {past.map(line=><div key={line.id} data-past="true" className={cn("sf-companion-message",line.type==="user"?"is-user":"is-companion")}>
                  {line.type==="ai"&&<CompanionAvatar className="sf-companion-message-avatar"/>}
                  <div className="sf-companion-message-content"><div className="sf-companion-bubble"><p>{line.text}</p></div></div>
                </div>)}
                {!!past.length && <div className="sf-past-end">历史记录
                  <button type="button" onClick={()=>{
                    if(!confirmClear)return setConfirmClear(true);
                    if(archiveKey && archiveKey===accountScopedKey("studyflow:chat:v1")){
                      try{localStorage.removeItem(archiveKey);localStorage.removeItem(archiveKey+":legacy");cloud?.clear();openThread();}catch{toast.error("清除失败");}
                    }
                  }}>{confirmClear?"确认清空全部对话":"清空"}</button>
                  {confirmClear&&<button type="button" onClick={()=>setConfirmClear(false)}>取消</button>}
                </div>}
                {messages.slice(-LIMIT).map(msg=><div key={msg.id} className={cn("sf-companion-message",msg.type==="user"?"is-user":"is-companion")} data-ocid={`study_tips.${msg.type}.item.${msg.id}`}>
                  {msg.type==="ai"&&<CompanionAvatar className="sf-companion-message-avatar"/>}
                  <div className="sf-companion-message-content">
                    <span className="sr-only">{msg.type==="ai"?"小水獭学伴":"我"}</span>
                    {msg.recap?<div className="sf-companion-recap"><div className="sf-companion-recap-heading"><ChartNoAxesColumnIncreasing size={18}/><strong>今日学习小结</strong><span>北京时间</span></div>
                      <div className="sf-companion-recap-metrics"><div><strong>{msg.recap.minutes}</strong><span>学习分钟</span></div><div><strong>{msg.recap.done}</strong><span>完成任务</span></div><div><strong>{msg.recap.pending}</strong><span>待办任务</span></div></div>
                      <p>{msg.recap.note ?? (msg.recap.minutes===0?"今天暂时没有有效学习记录。":"每一次记录，都是今天的积累。")}</p><button type="button" onClick={()=>onNavigate("history")}>查看学习记录 <ArrowRight size={15}/></button>
                    </div>:<div className="sf-companion-bubble"><p>{msg.text}</p>
                      {msg.guide && msg.id===latest.current && !busy && <div className="sf-guide-options">
                        {[...(msg.guide.prompts??[]),...(msg.guide.state?.minutes?["去专注","设为待办"]:[])].map(label=>
                          <button type="button" key={label} onClick={()=>{
                            if(msg.guide?.state&&!validStudy(studying.current,getActiveAccount()??"",Date.now()))return append({text:"这轮建议已过期，请再告诉我这次想学什么。"});
                            ask(label);
                          }}>{label}</button>)}
                      </div>}
                      {msg.retry&&<button type="button" className="sf-companion-inline-link"
                        onClick={()=>{if(validCard(msg.id))void askLocal("重试上次创建",msg.retry);}}>
                        核对并重试同一任务 <ArrowRight size={15}/>
                      </button>}
                      {msg.draft&&msg.id===latest.current&&<button type="button" className="sf-companion-inline-link"
                        onClick={()=>{if(validCard(msg.id) && msg.draft) {latest.current=0;onPrefill(msg.draft);}}}>
                        {msg.draft.kind==="task"?"去确认添加":msg.draft.kind==="focus"?"设置专注":"预填提醒"} <ArrowRight size={15}/>
                      </button>}
                      {msg.tasks&&<div className="sf-companion-task-card"><div className="sf-companion-task-count">{msg.tasks.caption ?? "当前待办"} · {msg.tasks.total} 项</div>
                        {msg.tasks.rows.map(t=><div className="sf-companion-task-row" key={t.id}><span><strong>{t.title}</strong><small>{t.group && t.group+" · "}{t.plannedMinutes} 分钟</small></span><button type="button" onClick={()=>void selectTask(msg,t)}>开始 <ArrowRight size={14}/></button></div>)}
                        <button className="sf-companion-inline-link" type="button" onClick={()=>onNavigate("plan")}>{msg.tasks.total?"查看全部待办":"添加待办"} <ArrowRight size={15}/></button>
                      </div>}
                      {msg.action&&<button className="sf-companion-inline-link" type="button" onClick={()=>onNavigate(msg.action!.page)}>{msg.action.label} <ArrowRight size={15}/></button>}
                    </div>}
                  </div>
                </div>)}
                {busy&&<div className="sf-companion-message is-companion"><CompanionAvatar className="sf-companion-message-avatar"/><div className="sf-companion-message-content"><div className="sf-companion-bubble" role="status">正在读取你的学习数据…</div></div></div>}
              </div>
            </div>}
          </div>
          <div className="sf-companion-composer shrink-0">
            <form onSubmit={handleSubmit} className="sf-companion-form" data-ocid="study_tips.input.panel">
              <input ref={inputRef} onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={()=>{composing.current=false;}} value={input} onChange={e=>setInput(e.target.value)} aria-label="给学习搭子发消息" placeholder="和小水獭聊聊你的学习…" maxLength={600} data-ocid="study_tips.input"/>
              <div className="sf-companion-note">
                <label><input type="checkbox" checked={saveHistory} disabled={busy} onChange={e=>{
                  if(!archiveKey)return;
                  try{
                    if(e.target.checked)localStorage.removeItem(archiveKey+":off");
                    else localStorage.setItem(archiveKey+":off","1");
                    setSaveHistory(e.target.checked);openThread();
                  }catch{toast.error("无法修改本机保存设置");}
                }}/>保存对话</label>
              </div>
              <button type="submit" disabled={!input.trim() || busy} aria-label="发送消息"
                data-ocid="study_tips.submit_button"
                onPointerDown={keepInputFocus}>
                <ArrowUp size={20}/>
              </button>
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
