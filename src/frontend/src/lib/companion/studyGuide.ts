// Read-only tutoring. Never turn a subject, example or follow-up into a write.
export type Study = {
  title: string;
  minutes?: number;
  owner: string;
  at: number;
  turns: number;
  choices?: {title:string; minutes?:number}[];
};
export type Guide = { text: string; state?: Study; prompts?: string[] };
export function validStudy(s: Study | undefined, owner: string, now: number) {
  return s &&
    s.owner === owner &&
    now >= s.at &&
    now - s.at < 900000 &&
    s.turns < 6
    ? s
    : undefined;
}
const digit = (n: string) =>
  "零一二三四五六七八九".indexOf(n.replace("两", "二"));
function number(n: string) {
  if (/^\d+$/.test(n)) return Number(n);
  const [a, b] = n.split("十");
  return b === undefined
    ? digit(a)
    : (a ? digit(a) : 1) * 10 + (b ? digit(b) : 0);
}
function steps(title: string) {
  if (/听力|精听|听写/.test(title))
    return [
      "不看原文听一遍，记下主题",
      "逐句听写没听清的片段，对照原文标出连读",
      "关掉字幕，跟读并复述",
    ];
  if (/词汇|单词|背词/.test(title))
    return [
      "遮住释义自测旧词",
      "只看错词，用每个词造一个短句",
      "打乱顺序，再测一次",
    ];
  if (/口语|口头/.test(title))
    return [
      "选一个熟悉的话题，列三个关键词",
      "录一段回答，回听后改掉最卡的一句",
      "脱稿再说一次",
    ];
  if (
    !/写作|作文/.test(title) &&
    /阅读|英语|英文|六级|四级|外语|日语/.test(title)
  )
    return [
      "读一段短文，圈出影响理解的词",
      "逐句找主干，回到原文定位答案",
      "合上原文，用两句话复述",
    ];
  if (/错题|数学|高数|概率|代数|微积分|物理|刷题/.test(title))
    return [
      "挑一道做错的题，写出已知条件",
      "不看答案重做，标出第一处卡点",
      "核对解法，写下下次怎么识别这类题",
    ];
  if (/编程|代码|python|sql|java|c\+\+|程序设计/i.test(title))
    return [
      "选一个小例子，先猜输出",
      "自己写一遍，再改一个输入试运行",
      "比较结果，记下出错的条件",
    ];
  if (/写作|作文|论文/.test(title))
    return [
      "写一句中心观点",
      "用一个例子展开成一段话",
      "删掉重复句，检查论据是否支持观点",
    ];
  if (/网络|操作系统|计组|组成原理|数据结构|408/.test(title))
    return [
      "挑一个机制，写下输入和输出",
      "用具体例子画出每一步变化",
      "合上书，从头讲一遍流程",
    ];
  return [
    "写下这次要弄懂的一个问题",
    "带着问题看例子，独立做一次",
    "合上资料，写下答案和仍不懂的地方",
  ];
}
export function guide(
  raw: string,
  owner: string,
  now: number,
  prior?: Study,
): Guide | undefined {
  const s = validStudy(prior, owner, now);
  if (s && /^(?:算了|不学了|取消|放弃|先不学)[。！!]*$/.test(raw.trim()))
    return { text: "已放下这轮安排，原有任务和计时未变。" };
  const q = raw
    .trim()
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248))
    .replace(/\s+/g, "")
    .replace(/[。！!？?]+$/, "");
  if (
    !owner ||
    !q ||
    /不要|不用|不想|不学|不打算|别|取消|假如|如果|例如|比如|删除|提醒|闹钟|记录|复盘|待办|任务|计时|专注|昨天|明天|后天|每天|每周|[“”「」]|然后|同时|或者|还是|改到明|学习了|学了|学过|学不|学多久了|多久没|学得|学完|学会了|习了|帮我写|代写|抄答案|做什么|如何做|完成了|学习情况|学习总结|写完作业|说一下|最近|多少分钟|多长时间|[“”「」"']/.test(
      q,
    )
  )
    return;
  if (
    /^(?:我|最近|英语|英文|六级|四级|背|的)*(?:单词|词汇)(?:总是|老是|怎么都|总|老|一直|就是|又|还是|都|背了)*(?:背不住|记不住|记了就忘|背了就忘|就忘|记不牢)(?:怎么办)?$/.test(
      q,
    )
  ) {
    return {
      text: "先把范围缩到 5 个词。合上单词表，看中文回想英文，只给没想起来的词补一句例句。隔十分钟再测，第二天先测这几个。要不要现在试一轮？",
      prompts: ["背单词10分钟", "背单词20分钟"],
    };
  }
  if (
    /^(?:我|最近|英语|英文|六级|四级|的)*(?:听力|听英语)(?:总是|老是|怎么都|总|一直|就是|都)*(?:听不懂|听不清|跟不上)(?:怎么办)?$/.test(
      q,
    )
  ) {
    return {
      text: "先用 20 秒音频判断卡点。看稿也不懂，就先弄清关键词；看稿能懂，合上稿子只听那一句，标出没听出来的连读。",
      prompts: ["练听力15分钟", "练听力30分钟"],
    };
  }
  const span =
    /(半个?小时|(?:\d+|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九])(?:个半小时|个?小时|分钟|min|刻钟))/gi;
  const found = q.match(span) || [];
  const name = q.replace(span, "").replace(/[，,]/g, "").replace(/吧$/, "");
  const adjust =
    s &&
    found.length > 0 &&
    /^(?:那就|我只有|我有|有|只有|就|换成|调整为|改成|改为|改到|给我|只剩|还是)?$/.test(
      name,
    );
  const follow =
    s &&
    /^(?:怎么学|怎么安排|具体怎么做|怎么分配时间|怎么练|帮我拆一下|详细一点|继续讲)$/.test(
      q,
    );
  const sub =
    s &&
    name.match(
      /^(?:我想|想|先|那就|学|做|练|练习|改练|换成|重点练|换个方向)*(听力|精听|口语|阅读|词汇|单词|写作|错题|刷题)$/,
    );
  let title = "";
  if (adjust || follow) title = s!.title;
  else if (sub)
    title =
      (/英语|英文|四级|六级/.test(s!.title) &&
      !["错题", "刷题"].includes(sub[1])
        ? "英语"
        : "") + sub[1];
  else {
    const lead = name.replace(
      /^(?:我)?(?:今天|现在|这会儿)?(?:我)?(?:打算|准备|想要|想|要|计划|决定|只有|有)?(?:先|用|花|拿出|来|去)?(?:来|去|想|要|先)?/,
      "",
    );
    const question = lead.match(
      /^(?:怎么学好|怎么学|如何学好|如何学|怎么复习|怎么练)(.+)$|^(.+?)(?:怎么学|怎么复习|怎么练|如何入门|从哪开始)$/,
    );
    const activity = lead.match(
      /^(?:学(?:习)?|复习|预习|练习|练|背|读|刷|做|写|重做|精读|精听)(?:一下|一会儿|一会|一段时间)?(.+)$/,
    );
    if (question) title = question[1] || question[2];
    else if (activity && !/^(学习|复习|预习|练习)$/.test(lead))
      title = lead.replace(/(?:一下|一会儿|一会)/, "");
    else if (
      /^(?:英语|英文|数学|高数|语文|物理|化学|生物|历史|地理|政治|概率论|数据结构|计算机网络|操作系统|六级|四级|考研英语|python|sql|java|听力|阅读|写作|口语|单词)$/i.test(
        lead,
      )
    )
      title = lead;
    else if (/^(?:学|学习|复习|预习|练习)$/.test(lead))
      return {
        text: "想学哪一科？也可以告诉我你有多少时间，我可以从待办里帮你挑。",
        prompts: ["学英语", "复习数学", "帮我安排学习"],
      };
    else return;
  }
  if (
    !title ||
    title.length > 36 ||
    (/[0-9]$/.test(title) && !/408$/.test(title)) ||
    /[，,；;。？?！!：:~～〜\-]|到底|多少|什么|有没有|怎么样|可以吗|学吗|了吗|去哪|吗$|呢$|分钟|小时|时间|安排|计划|推荐|今天|刚才|多长|想要|希望|怎么办|不懂|想学|难|进度|习惯|习方法|习搭子|习情况|习建议|习统计|习时长|习效率|习总结|习小结|习目标|习历史|习记录/.test(
      title,
    )
  )
    return;
  if (
    found.length > 1 ||
    /\d\s+\d|[负.\-]\s*\d|\d到\d|\d至\d|分钟半|小时半|大约|左右/.test(raw)
  )
    return { text: "这次打算学多久？告诉我一个确定的时长，我再帮你拆分。" };
  const v = found[0];
  const n = v
    ? number(v.replace(/(?:个半小时|个?小时|分钟|min|刻钟)$/i, ""))
    : 0;
  const minutes = v
    ? v.startsWith("半")
      ? 30
      : v.endsWith("小时")
        ? 60 * n + (v.includes("半") ? 30 : 0)
        : v.endsWith("刻钟")
          ? 15 * n
          : n
    : adjust || follow || sub || title === s?.title
      ? s?.minutes
      : undefined;
  if (
    minutes !== undefined &&
    (!Number.isInteger(minutes) || minutes < 1 || minutes > 180)
  )
    return { text: "一次专注可以选 1 到 180 分钟。你想给这一轮留多久？" };
  const continuing = !!(s && (adjust || follow || sub || title === s.title));
  const state = {
    owner,
    title,
    minutes,
    at: continuing ? s!.at : now,
    turns: continuing ? s!.turns + 1 : 0,
  };
  if (state.turns >= 6)
    return { text: "这轮安排已结束。请重新告诉我科目和时间。" };
  const [a, b, c] = steps(title);
  const english =
    /英语|英文|四级|六级/.test(title) &&
    !/口语|单词|听力|词汇|阅读|写作/.test(title);
  const prompts = english ? ["练听力", "背单词", "练口语"] : undefined;
  if (!minutes)
    return {
      state,
      text:
        "「" +
        title +
        "」可以先从这里开始：" +
        a +
        "。" +
        (english ? "也可以换成听力、单词或口语。" : "") +
        "这次有多少时间？",
      prompts: prompts ?? ["15分钟", "30分钟", "45分钟"],
    };
  const edge = Math.max(1, Math.floor(minutes / 5));
  const plan =
    minutes < 5
      ? a + "。"
      : edge +
        " 分钟" +
        a +
        "；" +
        (minutes - 2 * edge) +
        " 分钟" +
        b +
        "；最后 " +
        edge +
        " 分钟" +
        c +
        "。";
  return {
    state,
    text: "「" + title + "」这 " + minutes + " 分钟，建议这样用：" + plan,
    prompts,
  };
}

// Map only read-only requests; never turn an ambiguous sentence into an action.
export function readRequest(input: string) {
  const q = input
    .trim()
    .replace(/\s+/g, "")
    .replace(/[。！!？?]+$/, "");
  if (
    /不要|别|不想|假如|如果|取消|删除|不需要|设置|创建|添加|然后|同时|不查|不看|没做什么/.test(
      q,
    )
  )
    return input;
  if (
    /^(?:我想看看|帮我|给我|看看|查查|列出|我)?(?:今天|现在)?(?:还有|有|的)?(?:哪些作业|什么作业|作业清单|哪些事没做|什么没做|还有什么要做|要做什么|有哪些任务|没完成的任务)$/.test(
      q,
    )
  )
    return "有哪些待办";
  if (
    /^(?:请|我|帮我|给我|看看|查查|复盘一下)*(?:今天|今日)(?:我)?(?:的)?(?:学了多少分钟|学了多长时间|做了什么|学了啥|学了什么|完成了几项|学得怎么样|学习了多长时间|花了多久学习|学了几分钟|总结)$/.test(
      q,
    )
  )
    return "今日复盘";
  if (
    /^(?:帮我|请|看看)*(?:复盘|总结)(?:一下)?(?:我)?(?:今天|今日)(?:的学习|的学习情况)?$/.test(
      q,
    )
  )
    return "今日复盘";
  if (
    /^(?:最近|近|过去|这)(?:一周|7天|七天)(?:我)?(?:学习|的学习)?(?:情况|怎么样|总结|复盘|学得怎么样|学了多久)$/.test(
      q,
    )
  )
    return "近七天复盘";
  const budget = q
    .replace(/[，,]/g, "")
    .match(
      /^(?:我)?(?:今天|现在)?(?:还剩|只有|还有|有|剩下)([0-9一二三四五六七八九十两]+分钟|半小时)(?:能做什么|学什么好|学点什么|能学点啥|做点什么|先做什么|不知道学什么)?$/,
    );
  if (!budget) return input;
  const value = budget[1];
  const n = value === "半小时" ? 30 : number(value.slice(0, -2));
  return n > 0 && n <= 180 ? "我有" + n + "分钟帮我安排一项" : input;
}
