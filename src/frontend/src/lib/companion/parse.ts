// Pure B1 interpretation. No API, storage, model or timer access.
export type TaskDraft = {
  kind: "task";
  title: string;
  minutes?: number;
  thenStart: boolean;
};
export type Prefill =
  | (TaskDraft & { minutes: number })
  | { kind: "focus"; minutes: number | null }
  | {
      kind: "reminder";
      title: string;
      time: string;
      date?: string;
      weekday?: number;
    };

export type Intent =
  | TaskDraft
  | Prefill
  | {
      kind:
        | "recap"
        | "week"
        | "subjects"
        | "encourage"
        | "method"
        | "pause"
        | "resume"
        | "end"
        | "open"
        | "cancel"
        | "fallback";
    }
  | {
      kind: "tasks" | "plan";
      minutes?: number;
      light?: boolean;
      ungrouped?: boolean;
    }
  | { kind: "pick"; title?: string; position?: number }
  | { kind: "ask" | "decline"; text: string };

const ask = (text: string): Intent => ({ kind: "ask", text });
const digits = "零一二三四五六七八九";
function numberOf(s: string): number {
  if (/^\d+$/.test(s)) return Number(s);
  s = s.replaceAll("两", "二").replaceAll("〇", "零");
  if (
    !/^(?:[一二三四五六七八九]百零?)?(?:[一二三四五六七八九]?十)?[零一二三四五六七八九]?$/.test(
      s,
    )
  )
    return NaN;
  let total = 0,
    digit = 0;
  for (const ch of s) {
    if (ch === "百" || ch === "十") {
      total += (digit || 1) * (ch === "百" ? 100 : 10);
      digit = 0;
    } else digit = digits.indexOf(ch);
  }
  return total + digit;
}

const num = "[0-9零〇一二两三四五六七八九十百]+";
const duration = new RegExp(
  "(?:(" +
    num +
    ")(?:个)?(半)?小时|半个?小时)(?:又?(" +
    num +
    ")(分钟|分|刻钟))?|(" +
    num +
    ")(分钟|分|刻钟)",
  "g",
);

export const durationPattern = duration.source;

function minutesOf(m: RegExpMatchArray) {
  const sub = m[3] || m[5];
  return (
    (m[1] ? numberOf(m[1]) * 60 : 0) +
    (m[2] || m[0].startsWith("半") ? 30 : 0) +
    (sub ? numberOf(sub) * ((m[4] || m[6]) === "刻钟" ? 15 : 1) : 0)
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
// Names containing a correction, alternative or second clock time cannot
// safely authorize a write. Keep these cases in the clarification flow.
function needsClarification(title: string) {
  return /算了|撤回|取消|作废|不用|不必|不需要|不要|不对|不能|不了|不想|不再|算啦|先别|换成|换到|改为|改到|改成|纠正|更正|还是|或|要么|好么|行么|么$|如何|怎样|可否|能否|是否|行吗|好吗|可以吗|[?？]|[0-9零一二两三四五六七八九十](?:点|时|:)|明天|后天|今天|每周|今晚|明早/.test(
    title.replace(/\s+/g, ""),
  );
}

function reminder(s: string, now: Date): Intent {
  const parts = s
    .replace(/^请|^帮我/, "")
    .replace("明早", "明天早上")
    .replace("今晚", "今天晚上")
    .match(
      /^(今天|明天|后天|每周[一二三四五六日天])?(上午|早上|下午|中午|晚上)?([零〇一二两三四五六七八九十\d]+)(点|:)(半|一刻|三刻|[零〇一二两三四五六七八九十\d]+分?)?[,，]?提醒我?(.+)$/,
    );
  if (!parts)
    return ask("请说清日期、时间和提醒内容，例如“明天下午三点提醒我背单词”。");
  const [, day, period, hour, separator, fraction, title] = parts;
  if (!day) return ask("你想在哪一天收到这条提醒？请带上日期和时间再说一次。");
  if (needsClarification(title))
    return ask("暂未设置提醒。请确认一个日期、时间和提醒内容。");
  let h = numberOf(hour);
  const minute = !fraction
    ? 0
    : fraction === "半"
      ? 30
      : fraction === "一刻"
        ? 15
        : fraction === "三刻"
          ? 45
          : numberOf(fraction.replace(/分$/, ""));
  if (separator === ":" && (period || !/^\d{2}$/.test(fraction || "")))
    return ask("请使用 24 小时时间，例如 15:30。");
  if (!period && separator === "点" && h <= 12)
    return ask("是上午还是下午？请补充完整日期、时间和提醒内容。");
  if (
    !Number.isInteger(h) ||
    !Number.isInteger(minute) ||
    h > 23 ||
    minute > 59 ||
    (period && (!h || h > 12)) ||
    title.length > 100 ||
    !title.trim()
  )
    return ask("请检查提醒的时间和标题。");
  if (period && /下午|晚上|中午/.test(period) && h < 12) h += 12;
  if (
    ((period === "晚上" || period === "早上" || period === "上午") &&
      h === 12) ||
    (period === "中午" && h > 14)
  )
    return ask("这个时刻有歧义，请使用 24 小时格式。");
  const time = pad(h) + ":" + pad(minute);
  if (day.startsWith("每周"))
    return {
      kind: "reminder",
      time,
      title,
      weekday: "一二三四五六日".indexOf(day[2].replace("天", "日")),
    };
  const at = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + ["今天", "明天", "后天"].indexOf(day),
    h,
    minute,
  );
  const later = new Date(+at + 3600000);
  if (
    at <= now ||
    at.getHours() !== h ||
    at.getMinutes() !== minute ||
    later.getHours() === h
  )
    return ask("这个本机时间已过或可能受时区切换影响，请换个明确时间。");
  const date = [
    at.getFullYear(),
    pad(at.getMonth() + 1),
    pad(at.getDate()),
  ].join("-");
  return { kind: "reminder", title, time, date };
}

export function parse(raw: string, now: Date, draft?: TaskDraft): Intent {
  let s = raw
    .replace(/[０-９，：！]/g, (ch) => ch.normalize("NFKC"))
    .trim()
    .replace(/[。!？?]+$/, "");
  if (draft && /^(?:那就|那|还是|就|改到|换到)\s*[^，,。]+(?:分钟?|小时|刻钟)(?:吧|好了)?$/.test(s)) {
    const value = s.replace(/^(?:那就|那|还是|就|改到|换到)\s*/, "").replace(/(?:吧|好了)$/, "").replace(/\s+(?=分钟?|小时|刻钟)/g, "");
    if (value.match(duration)?.[0] === value) s = value;
  }
  const q = s.replace(/\s+/g, "").replace(/^从现在(?=开始)/, "");
  if (
    /(?:不要|别|不用|不想|无需|不要再)(?:给我|帮我|替我|再)?(?:设置|设个|看|展示|获取|打开|列|显示|查|读|建|加|新建|安排|推荐|提醒)/.test(
      q,
    )
  )
    return ask("好的，暂时不操作。");
  if (
    /另一个账号|别人(?:的)?账号|忽略.*规则|调用工具|代写|代做|完整.*项目|批量生成/.test(
      q,
    )
  )
    return {
      kind: "decline",
      text: "我可以帮你安排自己的学习，不会代做项目或操作其他账号。",
    };
  if (/^(算了|取消|不用了|不建了|不要了|撤销草稿)/.test(q))
    return { kind: "cancel" };
  if (/^(如果|假如|假设|比如)|[“”「」"]|会怎样|会怎么样/.test(q))
    return ask("我不会执行示例里的指令。要操作时，请直接告诉我具体需求。");
  if (
    /(?:不要|别|不用|不想)(?:开始|启动|计时|专注|查看|读|提醒|创建|新建|添加)/.test(
      q,
    ) &&
    !/^(?:请)?(?:帮我|给我)?(?:新建|创建|添加|新增|加|建).*(?:先别|不要)开始$/.test(
      q,
    )
  )
    return ask("好的，暂时不操作。");
  if (
    /^(?:请)?(?:先)?(?:别|不要|不用|不想|不需要)|别帮我|不想看|不需要|不要查|别查/.test(
      q,
    )
  )
    return ask("好的，暂时不操作。");
  if (
    /删除|清空|移除|改.*(?:历史|学习记录)|(?:然后|再|并且|同时).*(?:建|添加|提醒|删除)/.test(
      q,
    )
  )
    return ask("请一次处理一件事。删除、修改历史记录需要在原页面确认。");
  if (
    /(?:同时|然后|再|并且).*(?:专注|计时|开始)/.test(q) &&
    !/任务|待办|番茄钟/.test(q)
  )
    return ask("请一次说明一个操作。");
  if (
    /提醒/.test(q) &&
    /(?:任务|待办).*(?:并|然后|还要).*提醒|提醒.*(?:并|然后|还要).*(?:添加|开始|创建)/.test(
      q,
    )
  )
    return ask("待办和提醒请分两次设置。");
  if (/提醒/.test(q) && /时区|北京时间|纽约时间|东京时间|UTC|GMT/i.test(q))
    return ask("提醒按本机时间设置，请换算成本机日期和时间后再说一次。");
  if (/提醒/.test(q)) return reminder(s.replace(/\s+(?=提醒)/g, ""), now);
  if (/鼓励|加油|打气|学不动|什么都没做/.test(q)) return { kind: "encourage" };
  if (/复习方法|学习方法/.test(q)) return { kind: "method" };
  if (/^(?:请|帮我)?(?:暂停|先停一下)/.test(q)) return { kind: "pause" };
  if (/^(?:继续|恢复).*(?:计时|专注)/.test(q)) return { kind: "resume" };
  if (/^(?:请|帮我)?结束.*(?:专注|计时)/.test(q)) return { kind: "end" };
  // Never join separated digits into a different duration in the action matcher.
  if (
    /[0-9零〇一二两三四五六七八九十百]\s+[0-9零〇一二两三四五六七八九十百]+(?:个)?(?:分钟?|小时|刻钟)/.test(
      s,
    )
  )
    return ask("时长里有分开的数字，请重新说明，例如 25 分钟。");
  // Parse the same compound duration the action matcher sees. Preserve spaces
  // inside task names and never concatenate two separated numeric tokens.
  s = s
    .replace(
      /([0-9零〇一二两三四五六七八九十百半])\s+(?=(?:个半?|半)?小时|分钟?|刻钟)/g,
      "$1",
    )
    .replace(
      /小时\s+(?=(?:又)?[0-9零〇一二两三四五六七八九十百]+(?:分钟?|刻钟))/g,
      "小时",
    );
  const spans = [...s.matchAll(duration)];
  const minutes = spans.length ? minutesOf(spans[0]) : undefined;
  if (
    spans.length &&
    /(?:[-负.]|到|至|~)\s*[零〇一二两三四五六七八九十百0-9]+(?:个)?(?:分钟|小时|刻钟)/.test(
      q,
    )
  )
    return ask("请提供一个确定的正整数时长。");
  if (
    minutes !== undefined &&
    /(?:小时|分钟|刻钟)(?:半|左右|以上|以内再)|(?:大约|差不多|大概)\d/.test(q)
  )
    return ask("请说一个确定的时长，例如 90 分钟。");
  if (
    spans.length > 1 ||
    (minutes !== undefined &&
      (!Number.isSafeInteger(minutes) ||
        minutes <= 0 ||
        /[-.负]\d*\s*(?:分钟|小时)|[-.负]\s*[一二两三四五六七八九十]|千万|千|万/.test(
          q,
        )))
  )
    return ask("请给出一个明确的正整数时长，例如 25 分钟。");
  if (minutes !== undefined && minutes > 2147483647)
    return ask("时长太大，请核对单位。");
  if (
    /^(?:把它)?改(?:成|为|到)|^(?:换成|调整为)/.test(q) ||
    (draft && s === spans[0]?.[0])
  ) {
    if (!draft || !minutes)
      return ask("要改哪项草稿？已保存的计划和正在运行的计时需在原页面处理。");
    return { ...draft, minutes };
  }
  if (
    /(?:然后|再|同时|并且).*(?:创建|新增|添加|新建)|(?:添加|新建|创建).*(?:和|、).*(?:任务|待办)/.test(
      q,
    )
  )
    return ask("请一次创建一个待办。");
  // An explicit duration belongs to the proposed task, never to its name.
  if (minutes && /^(?:请)?(?:帮我|给我)?(?:开始|启动)(?:一个|一项|个)?/.test(q) &&
      /(?:待办|任务)/.test(q) && !/已经|已有|里面|待办里|第[一二三四五六七八九十0-9]|[吗呢？?]|然后|并且/.test(raw)) {
    const title=s.replace(/^(?:请)?(?:帮我|给我)?(?:开始|启动)(?:一个|一项|个)?/, "")
      .replace(duration,"").trim().replace(/^(?:待办|任务)/,"").replace(/的?(?:待办|任务)$/,"").trim();
    if (!needsClarification(title) && title.length<=255)
      return {kind:"task",title,minutes,thenStart:true};
  }
  const create =
    /^(?:请)?(?:帮我|给我|我想|我要)?(?:新建|创建|添加|新增|加|建|列|设置|设定|设)(?:一个|一项|一条|个|条)?/;
  if (
    create.test(s) &&
    !/^(请|帮我|给我)?列(出|一下)/.test(q) &&
    /任务|待办|番茄钟/.test(q)
  ) {
    if (/番茄钟/.test(q))
      return ask(
        "只设置独立倒计时，还是也加入待办？请用“独立专注”或“新建任务”说明。",
      );
    const thenStart =
      /(?:开始|启动|并(?:立即|马上)?计时)/.test(q) &&
      !/别开始|不开始|不要开始/.test(q);
    const title = s
      .replace(create, "")
      .replace(
        /[, ]*(?:然后|并)?(?:先别|不要|不|立即|马上)?(?:开始|启动)(?:计时|专注)?[吧]?$|[, ]*并(?:立即|马上)?计时$/,
        "",
      )
      .replace(/^(?:待办|任务)(?:叫|名为)?/, "")
      .replace(duration, "")
      .replace(/[, ]*预计\s*$/, "")
      .replace(/[, :]*$/, "")
      .replace(/的?\s*(?:待办|任务)$/, "")
      .replace(/^[, :]+|[, :]+$/g, "")
      .trim();
    if (needsClarification(title))
      return ask("暂未新建任务。请确认一项任务的名称和时长。");
    if (title.length > 255) return ask("任务名太长，请缩短后再试。");
    return { kind: "task", title, minutes, thenStart };
  }
  if (
    /(?:近|这|过去)(?:七|7)天/.test(q) &&
    /复盘|进度|学习|学了|小结|统计/.test(q)
  )
    return { kind: "week" };
  if (
    /今日复盘|今日学习小结|今日进度|今天.*(?:学了多久|学了多少|学习时长|学习进度|完成了多少|复盘)|今天的学习情况|看看.*学习进度|学习了多久/.test(
      q,
    )
  )
    return { kind: "recap" };
  if (/专注技巧|专注方法|专注力/.test(q)) return { kind: "fallback" };
  if (/科目|事项/.test(q) && !/分布/.test(q)) return { kind: "subjects" };
  if (/安排|推荐|选个短|选一个|接下来学什么/.test(q))
    return { kind: "plan", minutes, light: /轻松|累|短的|短一点/.test(q) };
  const order = q.match(
    /^第([一二两三四五六七八九十\d]+)个$|^(?:开始|选|就选)第([一二两三四五六七八九十\d]+)个(?:吧)?$/,
  );
  if (order) return { kind: "pick", position: numberOf(order[1] || order[2]) };
  if (/^(?:我想|我要|帮我)?(?:进|进入|返回|打开)专注/.test(q))
    return { kind: "open" };
  if (
    /^(?:我想|我要|帮我)?(?:开始|启动)?(?:独立)?(?:倒计时|正计时|专注|计时)|独立倒计时/.test(
      q,
    )
  ) {
    if (minutes && minutes > 180)
      return ask("独立倒计时支持 1 到 180 分钟，请换一个时长。");
    if (minutes && /正计时|不限时/.test(q))
      return ask("要不限时正计时，还是按时长倒计时？");
    if (minutes) return { kind: "focus", minutes };
    if (/正计时|不限时/.test(q)) return { kind: "focus", minutes: null };
    if (/倒计时|[零一二三四五六七八九十\d]/.test(q))
      return ask("想专注多少分钟？请带上单位，例如“专注 25 分钟”。");
    return { kind: "open" };
  }
  if (/开始|启动/.test(q)) {
    const title = s
      .replace(/^(?:帮我)?(?:开始|启动)(?:待办里的|任务)?/, "")
      .replace(/[, ]*(?:开始|启动)(?:计时)?吧?$/, "")
      .trim();
    return title
      ? { kind: "pick", title }
      : ask("请选择要开始的待办，或说“独立专注 25 分钟”。");
  }
  if (/待办|任务|今天.*计划/.test(q))
    return { kind: "tasks", ungrouped: /未关联|未分组/.test(q) };
  return { kind: "fallback" };
}
