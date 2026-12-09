import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, ChevronRight, Heart, ListChecks, Send, Sparkles, Timer, ChartNoAxesColumnIncreasing, SlidersHorizontal, X } from "lucide-react";
import { useGetSessions, useGetTasks } from "../hooks/useQueries";
import { buildDashboardAnalytics } from "../lib/dashboardAnalytics";
import { getActiveTimer } from "../lib/timer";
import type { Page } from "../components/Layout";
import "./companion.css";

type Style = "friendly" | "genz" | "casual" | "motivational";

const styleConfig: Record<
  Style,
  { label: string; emoji: string; color: string }
> = {
  friendly: {
    label: "友好",
    emoji: "🌸",
    color: "bg-pink-100 text-pink-700 border-pink-300",
  },
  genz: {
    label: "新潮",
    emoji: "💅",
    color: "bg-purple-100 text-purple-700 border-purple-300",
  },
  casual: {
    label: "随性",
    emoji: "😎",
    color: "bg-blue-100 text-blue-700 border-blue-300",
  },
  motivational: {
    label: "激励",
    emoji: "🔥",
    color: "bg-orange-100 text-orange-700 border-orange-300",
  },
};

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

type TipSet = Record<Style, string[]>;
type Tips = Record<string, TipSet>;

const tips: Tips = {
  专注技巧: {
    friendly: [
      "专注的第一步，是远离干扰！把手机放到另一个房间，让学习时光闪闪发光 🐱",
      "试试「两分钟法则」——如果一件事不到两分钟就能做完，现在就做！未来的自己会感谢你的 🌸",
      "很多同学边听背景音乐边学习会更专注！试试 lo-fi 或自然白噪音 ✨",
      "记得眨眼！认真的时候我们常常忘了——眼睛也需要休息哦 🐾",
      "每次学习前设定一个小而具体的目标。不是「学数学」，而是「做完 5 道题」。你可以的！💕",
      "番茄钟是你的好朋友——专注 25 分钟，休息 5 分钟。连小猫咪打猎也要打盹呢！😸",
    ],
    genz: [
      "家人们，手机赶紧拿走，放远点，这波专注力直接拉满 💅",
      "两分钟法则真的绝绝子——活儿很快的话直接搞定，别拖 🙌",
      "lo-fi 学习歌单直接给你学习博主的气场，快去试试 🎵",
      "眼睛也要休息啊宝，20-20-20 法则：每 20 分钟看 20 英尺外 20 秒，护眼绝了 👀",
      "明确目标 > 模糊目标，真的。「做完 5 道题」不是「学数学」，区别超大 ✨",
      "番茄钟真的被低估了，学习效率王者 🍅💅",
    ],
    casual: [
      "先把手机放一边吧，这招最管用。",
      "两分钟法则挺神的——事儿快的话现在就做完。",
      "背景放点 lo-fi 音乐学习起来挺舒服的，可以试试。",
      "记得隔会儿看看远处，眼睛会舒服很多。",
      "目标要具体一点，别光说「学习」，要说清楚到底想完成啥。",
      "番茄钟挺好用的，短时间的专注比马拉松式硬扛强多了。",
    ],
    motivational: [
      "清除一切干扰——手机拿走！每一秒专注都是对自己未来的投资！💪",
      "两分钟法则超强大！事情快就现在做！别在小事上拖延！🚀",
      "强者用 lo-fi 音乐进入心流！找到你的专注 BGM，掌控你的学习！🎯",
      "保护好眼睛！用 20-20-20 法则！健康的身体才有更好的状态！👁️",
      "设定明确目标！不是「学习」——去拿下「5 道题」！精准才能赢！🏆",
      "番茄钟就是你的武器！25 分钟极致专注！你比自己想象的更强！🔥",
    ],
  },
  记忆方法: {
    friendly: [
      "间隔重复就像给大脑发小零食——学完 1 天、3 天、一周后各复习一次，知识就黏住了！🐱",
      "编点好玩的顺口溜！越离谱越容易记，大脑就爱新鲜感 🌈",
      "把知识教给别人（哪怕是讲给玩偶猫听！）是最好的学习方式之一 🌸",
      "把新知识和已知的东西联系起来，你的大脑就是一张温暖的记忆网 ✨",
      "动手写下来！手写能让大脑用不同的方式编码信息，记得更牢 🖊️",
      "睡够觉！记忆在你睡觉时才真正巩固——美容觉也是补脑觉！😴",
    ],
    genz: [
      "间隔重复真的被严重低估了，用 Anki，直接封神 🃏",
      "编个最离谱的记忆口诀，越天马行空越记得住，记忆王者就是你 🧠",
      "讲给你的宠物或镜子听，真的，教别人=自己学会，这不是演习 💅",
      "把新东西和已经会的联系起来，大脑一关联就上头 fr",
      "手写笔记 > 打字，研究都说了更能记住 ✍️",
      "睡觉！大脑在你睡觉时处理信息，熬夜真的不是啥好氛围 😴",
    ],
    casual: [
      "间隔重复确实有效，Anki 免费又值得用。",
      "编点傻乎乎的口诀，越傻越好记。",
      "把内容讲出来，讲给自己或愿意听的人都行。",
      "新东西和已知的挂钩，会好记很多。",
      "偶尔手写，效果比想象中好。",
      "睡眠对记忆真的很重要，别熬。",
    ],
    motivational: [
      "间隔重复是顶尖学习者的秘密武器！用 Anki，主宰你的记忆！🧠",
      "编出疯狂的口诀！越夸张越深刻！记忆是肌肉——练起来！💪",
      "把学到的东西教出去！费曼学习法——讲不明白说明还没真懂！🎯",
      "连点成线！每个新概念跟旧知识连接，就是在盖你的知识堡垒！🏰",
      "动手写！研究证明手写记得更牢！回归纸笔，效果翻倍！✍️",
      "睡眠不是可选项！它是大脑巩固记忆的时刻！睡觉=得分！🔥",
    ],
  },
  战胜拖延: {
    friendly: [
      "先从 5 分钟开始！5 分钟你什么都能做，一旦开始往往就会继续下去 🌸",
      "把大任务拆成小猫咪……我是说小碎片！「写论文」变成「写一句话」🐱",
      "犒赏绑定超好用——只在学习时才听你最喜欢的歌单 🎵",
      "失误时对自己温柔一点，谁都会拖延，随时都可以重新开始！💕",
      "试试「先吃青蛙」——先把最难的任务干掉，剩下的都轻松了 ✨",
      "把学习空间布置得温馨一点！一个舒服、光线好的角落让你更愿意开始 🕯️",
    ],
    genz: [
      "5 分钟法则直接没有借口——先开始 5 分钟，宝，你会停不下来的 🙌",
      "大任务？拆它！「写论文」吓人，「写一句话」完全拿捏 fr",
      "犒赏绑定真的香——无聊的活儿才配听最爱播客 🎧",
      "别对自己太狠，自我关怀才是王道，反而做得更好 💅",
      "先吃青蛙宝——最难的任务先上，剩下的日子都是快乐 ✨",
      "把书桌布置成氛围感满满的，你自然就想待在那儿 ✨",
    ],
    casual: [
      "先开始 5 分钟就行，真的，开始了几乎总是会继续。",
      "把事情拆小点，「读 5 章」不如「看 2 页」来得不吓人。",
      "只有学习时才放喜欢的歌，会让你更想去学。",
      "拖延了别太苛责自己，大家都这样。",
      "先做最难的其实挺聪明，做完就轻松了。",
      "把学习的地方弄舒服点，真的有用。",
    ],
    motivational: [
      "立刻开始！5 分钟——没有借口！行动才能带来动力，而不是反过来！🔥",
      "把它拆小！大任务是大脑骗你的！变得够小，然后进攻！💪",
      "犒赏绑定是顶配策略！把最好的奖励留给学习时段！你值得！🏆",
      "停止自我攻击！重新聚焦，更强地杀回来！每个冠军都摔过！🚀",
      "先吃青蛙！最难的任务先上！做完之后一路下坡！干！💥",
      "打造你的主场！学习空间要让人想到成功！布好景，赢下今天！🎯",
    ],
  },
  备考技巧: {
    friendly: [
      "至少提前一周开始复习——临时抱佛脚压力太大了，你的大脑值得更好的对待！🌸",
      "历年真题是你的秘密武器！它们告诉你到底会考什么 🐱",
      "制定学习计划并坚持执行——每天少量，胜过一夜猛补！✨",
      "用自测代替单纯重读笔记——主动回忆的效果好太多了 💕",
      "考试前一晚睡个好觉，休息好的大脑会感谢你！😴",
      "考试当天吃顿好早餐——大脑需要能量才能发挥最好 🍳",
    ],
    genz: [
      "早开始宝，考前突击真的不行，你的焦虑不值得 📅",
      "历年真题真的被低估了？？直接告诉你考啥 no cap 📝",
      "每天少量复习 > 考前爆肝一整夜，这才是聪明学生 🧠",
      "自测！！主动回忆比光读笔记强好几个档次，有科学依据的 💅",
      "考前睡觉不是可选项，大脑要睡觉才能调出记忆 fr 😴",
      "吃早餐！！！饿着脑袋=发挥差，吃好了去冲考试 🍳",
    ],
    casual: [
      "早点开始复习，考前熬夜很难受。",
      "真题特别有用，真希望早点知道。",
      "每天学一点比一夜猛补强多了。",
      "自测比反复读更有效，确实。",
      "考前睡一觉，大脑需要它。",
      "考试当天吃早餐，听起来简单但有用。",
    ],
    motivational: [
      "现在就开始！你每拖一天，就是给对手多一天优势！今天开干！📅",
      "真题就是黄金！把它当藏宝图，通向你的满分！🗺️",
      "坚持每天学习！小行动叠加=巨大的结果！相信过程！💪",
      "主动回忆！疯狂自测！冠军就是这样炼成的！🏆",
      "睡眠就是备考！大脑在休息时巩固知识！睡觉=训练！",
      "给大脑加油！吃好喝好，以最好的状态上考场！🔥",
    ],
  },
  笔记方法: {
    friendly: [
      "康奈尔笔记法就像和笔记对话——左边问题，右边笔记，底部总结 🌸",
      "多用颜色和涂鸦！可视化的笔记更好记，也更有趣 🎨",
      "别什么都抄——用自己的话抓住关键点，大脑最喜欢这样！🐱",
      "记完 24 小时内复习一遍笔记——记忆保持率大幅提升！✨",
      "思维导图是把相关想法串起来的好办法 💕",
      "笔记里留白！看起来更清爽，也方便以后补充 📝",
    ],
    genz: [
      "康奈尔笔记法真的高级，问题+笔记+总结=学霸笔记模板 no cap 📒",
      "颜色全安排上宝，笔记要好看还要好用 🎨",
      "用自己的话写，别照抄，这才是真的理解 fr",
      "24 小时内复习笔记，记忆率蹭蹭涨，这不是开玩笑 📈",
      "思维导图真的绝，串知识点一把好手 🧠",
      "留白！！挤成一团的笔记是罪过，让它喘口气 📝",
    ],
    casual: [
      "康奈尔笔记法挺实用，没试过可以试试。",
      "颜色和图示让笔记事后好复习很多。",
      "用自己的话写，能帮你真正理解。",
      "写完尽快复习一遍，效果差很多。",
      "思维导图在知识点多时特别好用。",
      "别往一页塞太多，留点空间。",
    ],
    motivational: [
      "精通康奈尔笔记法！像专业人士一样整理笔记！条理清晰=考试碾压！📒",
      "用上颜色和图示！调动整个大脑！让笔记想忘都难！🎨",
      "你的语言=你的理解！学会转述！这才是真正学会的方式！💡",
      "24 小时内复习！这个习惯把顶尖学生和普通人区分开！现在就做！⏰",
      "思维导图解锁知识连接！看到全局！串联每个概念！🗺️",
      "留白就是力量！干净可读的笔记才是好笔记！质量大于数量！💪",
    ],
  },
  学习休息: {
    friendly: [
      "来一次真正的休息——不是刷手机！站起来、伸个懒腰、喝点水 🌸",
      "52/17 法则（学 52 分钟、休 17 分钟）是高效率人群推崇的节奏！✨",
      "休息时活动一下身体！哪怕走一小段路也能很好地重启大脑 🐱",
      "休息时别刷屏——那比休息还累。不如拉伸一下！💕",
      "休息时吃个健康小零食——大脑需要葡萄糖来继续运转！🍓",
      "休息时到户外或窗口待会儿——自然光是最神奇的情绪调节器！🌿",
    ],
    genz: [
      "真正的休息不是刷抖音宝，站起来、伸懒腰、喝水，这叫自我关怀 💧",
      "52/17 法则挺神的——52 分钟学、17 分钟休，研究都验证过 ⏱️",
      "休息时动一动 fr，走一小圈=大脑重启，有科学依据 🚶",
      "休息刷屏根本不是休息，更累，咱都知道但听不听呢 😭",
      "休息时吃个健康零食，给继续冲内容加油 🍓",
      "去外面或窗边待会儿，自然光是免费的情绪提升器 ☀️",
    ],
    casual: [
      "真离开书桌待会儿，别光刷手机。",
      "如果番茄钟嫌短，52/17 其实挺合适。",
      "起来走动一下，哪怕去厨房倒杯水。",
      "社交媒体的休息其实不放松，换点别的。",
      "吃点东西，大脑需要能量。",
      "望望窗外，或者出去走走。",
    ],
    motivational: [
      "真正的休息是策略性恢复！彻底离开——这是大脑巩固记忆的时刻！💪",
      "52/17 法则！顶尖高手的节奏！努力地学，聪明地休！⏱️",
      "动起来！运动给大脑供氧！每次休息都是一次升级！🏃",
      "拒绝无脑刷屏！保护好你的休息！大脑需要真正的恢复！🧠",
      "补充能量！休息时吃东西=持续输出！像运动员一样对待身体！🍎",
      "自然光和新鲜空气！走出去！冠军在大自然里重启！🌿",
    ],
  },
  数学技巧: {
    friendly: [
      "每天练几道题远胜于一次性狂刷——哪怕 10 道也能保持手感！🐱",
      "一定要写过程！它能帮你发现错误并从中学习 🌸",
      "理解公式背后的原理，而不只是死记——一切就豁然开朗了！✨",
      "Khan Academy 免费又好用，特别适合补知识漏洞 💕",
      "别跳过步骤，哪怕你觉得自己能心算——错误就藏在那里！🎯",
      "错题是最好的老师！温柔地分析错误，从中成长 🐾",
    ],
    genz: [
      "每天刷数学 > 考前狂补 no cap，哪怕一天 10 道也是稳定进步 📐",
      "写过程宝，不只是给老师看的，真的能帮你抓错 fr",
      "理解公式为啥成立，光背不理解没意义 🧮",
      "可汗学院免费还好用，补漏洞直接选它，等于白嫖家教 💅",
      "别跳步骤，哪怕看着简单，错就藏在那儿 ✍️",
      "错题就是学习宝，分析它、变强，直接进化 📈",
    ],
    casual: [
      "每天做几道题，比一次性做一大堆好。",
      "写下过程，能帮你找到错在哪。",
      "试着理解公式为什么成立，而不是光背。",
      "可汗学院真的又好又免费。",
      "步骤别跳太快，错误就出在那儿。",
      "从错题里学，那才是真正的提升。",
    ],
    motivational: [
      "每天练习！哪怕一天 10 道，日积月累就是精通！开始吧！💪",
      "写出每一步！冠军就是这样消灭错误的！精准致胜！🎯",
      "理解原理！公式是工具——理解了它们就永远不会让你失望！🔧",
      "可汗学院免费！知识漏洞没有借口！资源到处都是！📚",
      "绝不跳步！马虎是优秀的敌人！做到彻底！✍️",
      "拥抱错题！每个错误都是教训！分析、调整、征服！🏆",
    ],
  },
  阅读速度: {
    friendly: [
      "试着用手指或铅笔当指针——它能让你的视线更稳定地扫读！🌸",
      "减少默读（心里逐字念出来），读得更快的同时还能理解 🐱",
      "先读每段的开头和结尾句来预览内容——真的超有用！✨",
      "积累词汇量能自然提速——每天学一个新词！💕",
      "坚持阅读！速度和任何技能一样，靠练出来 🐾",
      "阅读时排除干扰——专注时的速度总比走神时快 📖",
    ],
    genz: [
      "用手指当指针，视线更稳，速度直接起飞 no cap 👆",
      "默读才是拖慢你的元凶宝——压掉心里那个声音 fr fr",
      "先读每段首尾句，等于开启预览模式，真的好用 👀",
      "词汇量=阅读速度，日积月累的，每天背点词 📚",
      "阅读速度本质就是个技能，练=进步，没有捷径 ✨",
      "无干扰阅读直接 2 倍速，专注模式开起来 📵",
    ],
    casual: [
      "用手指当引导，比想象中有用。",
      "别在心里逐字念，会拖慢你。",
      "先扫每段首尾句预览一下。",
      "词汇量大，长期看会读得更快。",
      "多读就行，速度跟别的技能一样靠练。",
      "要快读时把干扰清掉。",
    ],
    motivational: [
      "用指针法！有目的地引导视线！速度是练出来的技能！👆",
      "关掉内心的声音！减少默读，解锁阅读超能力！🚀",
      "先预览首尾句！像战略家一样阅读，而不只是学生！🎯",
      "积累词汇！每个新词都是更快更深阅读的弹药！📚",
      "每天练习！阅读速度是一块肌肉！练得越多，读得越快！💪",
      "只开专注模式！走神阅读就是浪费时间！排除一切干扰！🔥",
    ],
  },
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

interface Message {
  id: number;
  type: "user" | "ai";
  text: string;
  source?: "tip" | "encouragement" | "recap" | "system";
  recap?: {minutes:number;done:number;pending:number};
}
let msgId = 0;
const companion = {portrait: "/assets/generated/study-cat-mascot-transparent.dim_400x400.png"};
const encouragement: Record<Style,string[]> = {
  friendly:["不用一下子完成所有事，先做一件小事就好。","认真学习，也记得给自己留一点休息时间。"],
  genz:["先拿下一小步，再继续推进。今天的节奏由你决定！","不和别人比进度，专心搞定眼前这一项。"],
  casual:["先做一点，状态好了再继续。","累了就歇会儿，接下来慢慢做。"],
  motivational:["把目标变成下一步行动，完成一项就是一次进展。","从可执行的小目标开始，持续推进就有积累。"],
};
function pick(list:string[]){return list[Math.floor(Math.random()*list.length)];}
function getResponse(topic: string, style: Style): string {
  return tips[topic] ? pick(tips[topic][style]) : "目前可以提供预设学习技巧。请选择一个学习话题。";
}
function getResponseForInput(input: string, style: Style): string {
  const lower=input.toLowerCase();
  const topic=topics.find(t=>lower.includes(t)) ?? Object.entries(keywordMap).find(([keyword])=>lower.includes(keyword))?.[1];
  if(topic)return getResponse(topic,style);
  if(/鼓励|加油|打气/.test(input))return pick(encouragement[style]);
  return "目前我只能通过关键词匹配预设学习技巧，还不能理解任意问题。可以试试「专注技巧」「记忆方法」，或使用今日复盘查看实际学习记录。";
}
function CompanionAvatar({ className }: { className: string }) {
  return <span aria-hidden="true" className={cn("sf-companion-avatar",className)} style={{backgroundImage:`url(${companion.portrait})`}}/>;
}
type Props={onNavigate:(page:Page)=>void;onStartTask:(id:number)=>void};
export default function StudyTipsPage({onNavigate,onStartTask}:Props) {
  const [style,setStyle]=useState<Style>("friendly");
  const [messages,setMessages]=useState<Message[]>([]);
  const [input,setInput]=useState("");
  const [panel,setPanel]=useState<"tasks"|"topics"|null>(null);
  const [toolsOpen,setToolsOpen]=useState(false);
  const sessions=useGetSessions();
  const tasks=useGetTasks();
  const messageListRef=useRef<HTMLDivElement>(null);
  const panelRef=useRef<HTMLDivElement>(null);
  const inputRef=useRef<HTMLInputElement>(null);
  const [now,setNow]=useState(Date.now);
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
  useEffect(()=>{const t=window.setInterval(()=>setNow(Date.now()),30000);return ()=>clearInterval(t);},[]);
  const ready=!sessions.isError&&!tasks.isError&&sessions.data!==undefined&&tasks.data!==undefined;
  const recap=ready?buildDashboardAnalytics(sessions.data??[],tasks.data??[],[],now):null;
  const pending=(tasks.data??[]).filter(t=>t.status==="todo");
  const active=getActiveTimer();
  useEffect(()=>{
    const list=messageListRef.current;
    if(list&&messages.length)list.scrollTop=list.scrollHeight;
  },[messages]);
  useEffect(()=>{if(panel)panelRef.current?.scrollIntoView({block:"nearest"});},[panel]);
  const sendMessage=(userText:string,response:string,source:Message["source"],summary?:Message["recap"])=>{
    setPanel(null);
    setToolsOpen(false);
    const pair:Message[]=[{id:msgId++,type:"user",text:userText},{id:msgId++,type:"ai",text:response,source,recap:summary}];
    setMessages(prev=>[...prev,...pair]);
  };
  const handleTopicClick=(topic:string)=>sendMessage(topic,getResponse(topic,style),"tip");
  const handleRecap=()=>{
    if(!recap){sendMessage("今日复盘",sessions.isError||tasks.isError?"学习记录读取失败，请重试。":"学习记录正在加载，请稍后再查看。","system");return;}
    const text=`今日学习小结（北京时间）\n累计学习 ${recap.todayMinutes} 分钟\n今日完成 ${recap.plan.done} 项任务 · 当前待办 ${pending.length} 项\n${recap.todayMinutes===0?"暂无有效学习记录。":"学习时长来自已保存的有效学习记录。"}`;
    sendMessage("今日复盘",text,"recap",{minutes:recap.todayMinutes,done:recap.plan.done,pending:pending.length});
  };
  const handleSubmit=(e:React.FormEvent)=>{
    e.preventDefault();
    const trimmed=input.trim();
    if(!trimmed)return;
    if(/^(今日复盘|今天学了多久|今日学习小结)$/.test(trimmed)){handleRecap();setInput("");return;}
    sendMessage(trimmed,getResponseForInput(trimmed,style),/鼓励|加油|打气/.test(trimmed)?"encouragement":"tip");setInput("");
  };
  const handleStyleChange=(newStyle:Style)=>setStyle(newStyle);
  const actions=[
    {name:active?"继续计时":"开始专注",desc:active?"返回当前计时":"进入专注计时",Icon:Timer,run:()=>onNavigate(active==="task"?"plan":"focus")},
    {name:"选择待办",desc:tasks.isError?"读取失败":tasks.data?`${pending.length} 项待完成`:"读取任务中",Icon:ListChecks,run:()=>{setToolsOpen(true);setPanel(p=>p==="tasks"?null:"tasks");}},
    {name:"学习技巧",desc:"8 类实用话题",Icon:BookOpen,run:()=>{setToolsOpen(true);setPanel(p=>p==="topics"?null:"topics");}},
    {name:"今日复盘",desc:"查看真实学习小结",Icon:ChartNoAxesColumnIncreasing,run:handleRecap},
    {name:"学习鼓励",desc:"给自己一点动力",Icon:Heart,run:()=>sendMessage("给我一点鼓励",pick(encouragement[style]),"encouragement")},
  ];
  const showTools=(next:"tasks"|"topics"|null=null)=>{setToolsOpen(true);setPanel(next);};
  return <div className="sf-companion flex-1 min-h-0 flex flex-col" data-ocid="study_tips.page">
    <header className="sf-chat-band sf-chat-header shrink-0 sf-companion-header">
      <div className="sf-page-container sf-chat-inner sf-companion-heading">
        <div className="sf-companion-heading-identity"><div><h1 className="page-title">学习搭子</h1><p>让每一次学习都有回应。</p></div></div>
        <div className="sf-companion-header-actions"><label className="sf-companion-style"><span>交流风格</span><select aria-label="搭子风格" data-ocid="study_tips.style.tab" value={style} onChange={e=>handleStyleChange(e.target.value as Style)}>{(Object.keys(styleConfig) as Style[]).map(s=><option key={s} value={s}>{styleConfig[s].label}</option>)}</select></label><button className="sf-companion-mobile-tools" type="button" aria-label="学习工具" aria-expanded={toolsOpen} aria-controls="companion-tools" onClick={()=>{setToolsOpen(v=>!v);setPanel(null);}}>{toolsOpen?<X size={19}/>:<SlidersHorizontal size={19}/>}</button></div>
      </div>
    </header>
    <div className="sf-chat-band sf-companion-body">
      <div className="sf-page-container sf-chat-inner sf-companion-workspace">
        <section className="sf-companion-chat" aria-label="搭子对话">
          <div className="sf-companion-chat-head"><CompanionAvatar className="sf-companion-chat-avatar"/><div><strong>猫咪学伴</strong><span>本地陪伴 · 学习助手</span></div><button type="button" className="sf-companion-head-link" onClick={()=>showTools("topics")}><BookOpen size={16}/> 学习话题</button></div>
          <div ref={messageListRef} className="sf-companion-scroll" data-ocid="study_tips.chat">
            {messages.length===0?<div className="sf-companion-welcome">
              <img src={companion.portrait} alt="猫咪学伴" className="sf-companion-welcome-art"/>
              <div className="sf-companion-eyebrow"><Sparkles size={16}/> 今天的学习时光</div><h2>今天，一起学点什么？</h2><p>不妨从一件小事开始。<br/>我可以陪你整理思路，看看今天的进步。</p>
              <div className="sf-companion-starters"><button type="button" onClick={handleRecap}><ChartNoAxesColumnIncreasing size={17}/> 看看今日进度 <ChevronRight size={15}/></button><button type="button" onClick={()=>showTools("tasks")}><ListChecks size={17}/> 选一项待办 <ChevronRight size={15}/></button><button type="button" onClick={()=>sendMessage("给我一点鼓励",pick(encouragement[style]),"encouragement")}><Heart size={17}/> 给我一点鼓励 <ChevronRight size={15}/></button></div>
            </div>:<div className="sf-companion-conversation"><div className="sf-companion-day">本次对话</div><div role="log" aria-live="polite" className="sf-companion-messages">
              <AnimatePresence initial={false}>{messages.map(msg=><motion.div key={msg.id} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} transition={{duration:.2}} className={cn("sf-companion-message",msg.type==="user"?"is-user":"is-companion")} data-ocid={`study_tips.${msg.type}.item.${msg.id}`}>
                {msg.type==="ai"&&<CompanionAvatar className="sf-companion-message-avatar"/>}
                <div className="sf-companion-message-content">{msg.type==="ai"&&<div className="sf-companion-message-name">猫咪学伴{msg.source==="system"&&<span> · 状态提示</span>}</div>}
                {msg.recap?<div className="sf-companion-recap"><div className="sf-companion-recap-heading"><ChartNoAxesColumnIncreasing size={18}/><strong>今日学习小结</strong><span>北京时间</span></div><div className="sf-companion-recap-metrics"><div><strong>{msg.recap.minutes}</strong><span>学习分钟</span></div><div><strong>{msg.recap.done}</strong><span>完成任务</span></div><div><strong>{msg.recap.pending}</strong><span>待办任务</span></div></div><p>{msg.recap.minutes===0?"今天暂时没有有效学习记录。":"每一次记录，都是今天的积累。"}</p><button type="button" onClick={()=>onNavigate("history")}>查看学习记录 <ArrowRight size={15}/></button></div>:<div className="sf-companion-bubble"><p>{msg.text}</p></div>}
                </div>
              </motion.div>)}</AnimatePresence>
            </div></div>}
          </div>
          <div className="sf-companion-composer shrink-0">
            <div className="sf-companion-topics" data-ocid="study_tips.topics">{topics.slice(0,3).map(topic=><button key={topic} type="button" onClick={()=>handleTopicClick(topic)}>{topic}</button>)}<button type="button" onClick={()=>showTools("topics")}>全部话题 <ChevronRight size={13}/></button></div>
            <form onSubmit={handleSubmit} className="sf-companion-form" data-ocid="study_tips.input.panel"><input ref={inputRef} value={input} onChange={e=>setInput(e.target.value)} aria-label="给学习搭子发消息" placeholder="输入学习关键词…" maxLength={600} data-ocid="study_tips.input"/><button type="submit" disabled={!input.trim()} aria-label="发送消息" data-ocid="study_tips.submit_button"><Send size={19}/><span>发送</span></button></form>
            <p className="sf-companion-note">本地预设互动，尚未接入 AI 模型。</p>
          </div>
        </section>
        <aside id="companion-tools" className="sf-companion-rail" data-open={toolsOpen} aria-label="学伴与学习工具">
          <section className="sf-companion-profile">
            <div className="sf-companion-portrait"><img src={companion.portrait} alt="猫咪学伴"/></div><div className="sf-companion-profile-copy"><strong>你的猫咪学伴</strong><p>{active?"正在陪你计时":"陪你保持自己的学习节奏"}</p></div>
            <div className="sf-companion-progress"><span>今日学习</span>{recap?<strong>{recap.todayMinutes}<small> 分钟</small></strong>:<strong className="sf-companion-progress-unavailable">{sessions.isError||tasks.isError?"暂不可用":"读取中"}</strong>}<div>{tasks.isError?"任务暂不可用":tasks.data?`${pending.length} 项待办`:"读取任务中"}</div></div>
          </section>
          <section className="sf-companion-help" aria-label="快捷学习帮助"><div className="sf-companion-section-heading"><h2>学习工具</h2><button type="button" className="sf-companion-close-tools" onClick={()=>{setToolsOpen(false);setPanel(null);}} aria-label="关闭学习工具"><X size={18}/></button></div><div className="sf-companion-actions">{actions.map(({name,desc,Icon,run},i)=><button type="button" key={i} onClick={run} aria-expanded={i===1?panel==="tasks":i===2?panel==="topics":undefined}><span className="sf-companion-action-icon"><Icon size={19}/></span><span className="sf-companion-action-copy"><strong>{name}</strong><small>{desc}</small></span><ChevronRight size={15} className="sf-companion-chevron"/></button>)}</div></section>
          {panel&&<section ref={panelRef} className="sf-companion-panel"><div className="sf-companion-section-heading"><h2>{panel==="tasks"?"选择学习任务":"选择学习话题"}</h2><button type="button" onClick={()=>setPanel(null)} aria-label="收起选择"><X size={17}/></button></div>{panel==="tasks"?<>
            {tasks.isError?<p role="alert">任务读取失败。<button type="button" onClick={()=>void tasks.refetch()}>重新加载</button></p>:!tasks.data?<p role="status">正在读取待办…</p>:pending.length===0?<p>暂无待办任务。<button type="button" onClick={()=>onNavigate("plan")}>去学习计划添加</button></p>:<div className="sf-companion-tasks">{pending.map(t=><div key={t.id}><span><strong>{t.title}</strong><small>{t.plannedMinutes} 分钟</small></span><button type="button" onClick={()=>onStartTask(t.id)} disabled={!!active}>开始 <ArrowRight size={14}/></button></div>)}</div>}
            {active&&<p>请先结束当前计时，再开始新任务。<button type="button" onClick={()=>onNavigate(active==="task"?"plan":"focus")}>返回计时</button></p>}
          </>:<div className="sf-companion-topic-grid">{topics.map(topic=><button key={topic} type="button" onClick={()=>handleTopicClick(topic)}>{topic}<ChevronRight size={14}/></button>)}</div>}</section>}
        </aside>
      </div>
    </div>
  </div>;
}
