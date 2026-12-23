// Mobile adaptation of web #51 bb3f50e. Only existing read operations are available.
import type { Task, Subject, Session, TaskCollection } from '../api/types'
import type { snapshot } from './timerRecovery'
import { summarize, studyDay, studyTime } from './study'

export type Reader = {
  listTasks: (query?: {status:'todo'})=>Promise<Task[]>
  listSubjects: ()=>Promise<Subject[]>
  getSessions: ()=>Promise<Session[]>
  listCollections: ()=>Promise<TaskCollection[]>
}
type Choice = Pick<Task,'id'|'title'|'plannedMinutes'|'collectionId'> & {group?:string}
type Reply = {
  text:string
  page?:'history'|'plan'|'focus'
  tasks?:{total:number;caption:string;rows:Choice[]}
  plan?:Plan
}
export type Context = {plan:Plan;choices:Choice[];turns:number;at:number;owner:string}
type Intent = {kind:'encourage'|'plan'|'recap'|'week'|'unknown';minutes?:number;light?:boolean}
export type CoachOptions = {
  clock: () => number;
  timer: () => ReturnType<typeof snapshot>;
};
export type Plan = {
  minutes?: number;
  light: boolean;
  count: number;
  skipped: number[];
  preference?: string;
  exclude?: string;
};

const time = {format:(at:number)=>studyTime(at).slice(-5)}
const label = (title: string) =>
  title.length > 28 ? Array.from(title).slice(0, 26).join("") + "…" : title;
const dayMs = 86400000;

function timerNote(value: ReturnType<typeof snapshot>, at: number) {
  if (!value) return "";
  const { resumedAt, accumulatedSec } = value.timer;
  const sec =
    accumulatedSec +
    (resumedAt === null ? 0 : Math.max(0, Math.floor((at - resumedAt) / 1000)));
  const cap = value.kind === "focus" ? value.timer.targetSec : null;
  const duration = Math.min(cap ?? sec, sec);
  const state =
    cap !== null && sec >= cap
      ? "已到时"
      : resumedAt === null
        ? "已暂停"
        : "进行中";
  return (
    "本机计时" +
    state +
    "，累计" +
    (duration < 60 ? duration + " 秒" : Math.floor(duration / 60) + " 分钟") +
    "，未计入。"
  );
}

async function review(
  api: Reader,
  at: number,
  options: CoachOptions,
  week: boolean,
  distribution: boolean,
  compare: boolean,
): Promise<Reply> {
  const clock = timerNote(options.timer(), at);
  const [sessions, taskSnapshot, subjects] = await Promise.all([
    api.getSessions(),
    week || distribution
      ? undefined
      : api.listTasks().then((rows) => ({ rows, readAt: options.clock() })),
    distribution ? api.listCollections() : undefined,
  ]);
  const report = summarize(sessions, at)
  const events = report.rows
  const total = week ? report.seven : report.today
  const scope = week ? '近七天' : '今天'
  const stamp = '截至北京时间 ' + time.format(at)
  const start = week ? report.days[0].day : studyDay(at)
  if (subjects) {
    const names = new Map(subjects.map((s) => [s.id, s.name]));
    const buckets = new Map<number | null, number>();
    for (const e of events) {
      if (studyDay(e.at) < start) continue;
      const id = e.collectionId ?? null;
      buckets.set(id, (buckets.get(id) ?? 0) + e.duration);
    }
    const lines = [...buckets]
      .sort((a, b) => b[1] - a[1])
      .map(
        ([id, n]) =>
          (id === null ? "未分类" : (names.get(id) ?? "集合已不可用")) +
          " " +
          n +
          " 分钟",
      );
    return {
      text:
        stamp +
        "，" +
        scope +
        (total
          ? "共记录 " + total + " 分钟。" + lines.join("，") + "。"
          : "还没有已保存的记录。") +
        clock,
      page: "history",
    };
  }
  if (week) {
    const days = report.days.filter((d) => d.minutes > 0).length;
    let detail = "";
    if (compare) {
      // Compare two seven-calendar-day slices ending at the same Beijing time.
      // Without an event predating both windows, account coverage is unknown.
      const end = at - 7 * dayMs;
      const since = start*dayMs-28800000 - 7 * dayMs;
      if (!events.some((e) => e.at <= since))
        detail = "较早的记录不足，暂不比较。";
      else {
        const previous = events.reduce(
          (n, e) =>
            e.at >= since && e.at <= end ? n + e.duration : n,
          0,
        );
        const diff = total - previous;
        detail =
          diff === 0
            ? "与前七天同期持平。"
            : "比前七天同期" +
              (diff > 0 ? "多" : "少") +
              " " +
              Math.abs(diff) +
              " 分钟。";
      }
    }
    return {
      text:
        stamp +
        "，近七天" +
        (days
          ? "有 " + days + " 天留下记录，共 " + total + " 分钟。"
          : "还没有已保存的记录。") +
        detail +
        clock,
      page: "history",
    };
  }
  if (!taskSnapshot) throw new Error("Missing task snapshot");
  const tasks = taskSnapshot;
  const pending = tasks.rows.filter((t) => t.status === "todo").length;
  const done = tasks.rows.filter(t=>t.status==='done' && t.completedAt!=null &&
    t.completedAt<=at && studyDay(t.completedAt)===studyDay(at)).length
  return {
    text: (total ? '今天已保存 '+total+' 分钟。' : '今天还没有已保存的记录。')+
      '今日完成 '+done+' 项，还有 '+pending+' 项待办。'+clock+
      stamp+'，任务读取于 '+time.format(tasks.readAt)+'。',
    page:'history'
  }
}

function followup(q: string, ctx?: Context): Plan | undefined {
  if (!ctx?.plan || !ctx.choices?.length) return;
  const old = ctx.plan;
  const ordinal = q.match(/第([一二三四五1-5])[个项]/)?.[1] ?? "一";
  const index = Number(ordinal)
    ? Number(ordinal) - 1
    : "一二三四五".indexOf(ordinal);
  const skipped = ctx.choices[index];
  if (!skipped) return;
  return {
    ...old,
    skipped: [...old.skipped, skipped.id],
    preference: index === 0 ? undefined : old.preference,
  };
}

async function arrange(api: Reader, plan: Plan): Promise<Reply> {
  const { minutes, light, count, preference, skipped } = plan;
  const rows = await api.listTasks({status:"todo"});
  const seen = new Set(skipped);
  const candidates = rows.filter((t) => {
    if (t.status !== "todo" || seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });
  if (
    plan.exclude &&
    !rows.some((t) => t.status === "todo" && t.title.trim() === plan.exclude)
  )
    return { text: "请告诉我要跳过的完整待办名称。", page: "plan" };
  const available = candidates.filter((t) => t.title.trim() !== plan.exclude);
  if (!available.length)
    return {
      text:
        skipped.length || plan.exclude
          ? "没有其他可选待办了。想换个节奏，可以做一次独立专注。"
          : "目前没有待办。想先学一会儿，可以从独立专注开始。",
      page: "focus",
    };
  const valid = (t: Task) =>
    Number.isSafeInteger(t.plannedMinutes) && t.plannedMinutes > 0;
  const fits = (t: Task) =>
    valid(t) && (!minutes || t.plannedMinutes <= minutes);
  let pool = available.filter(fits);
  if (minutes || light || count === 1)
    pool.sort(
      (a, b) => (light || !minutes ? 1 : -1) * (a.plannedMinutes - b.plannedMinutes),
    );
  if (preference) {
    const exact = available.filter((t) => t.title.trim() === preference);
    if (!exact.length)
      return {
        text: "待办里没有找到「" + label(preference) + "」。请核对名称。",
        page: "plan",
      };
    if (exact.length > 1)
      return {
        text: "有多项同名待办，请先在计划页核对集合和时长。",
        page: "plan",
      };
    const preferred = exact[0];
    if (!valid(preferred))
      return { text: "这项待办缺少有效时长，先在计划页补充吧。", page: "plan" };
    if (!fits(preferred))
      return {
        text:
          "「" +
          label(preferred.title) +
          "」预计 " +
          preferred.plannedMinutes +
          " 分钟，超出可用时间。请重新说明可用时间或优先项。",
        page: "plan",
      };
    pool = [preferred, ...pool.filter((t) => t.id !== preferred.id)];
  }
  if (!pool.length) {
    const n = Math.min(10, minutes ?? 10);
    return {
      text:
        "没有时长合适的待办。可以先独立专注 " + n + " 分钟，原计划保持不变。",
      page: "focus",
    };
  }
  const chosen: Task[] = [];
  let sum = 0;
  const sequence = count > 1;
  if (sequence && !minutes)
    return { text: "一共能用多少分钟？请带上总时间和想安排的项数。" };
  for (const t of pool) {
    if (sequence && sum + t.plannedMinutes > minutes!) continue;
    chosen.push(t);
    sum += t.plannedMinutes;
    if (chosen.length === (sequence ? count : 2)) break;
  }
  const first = chosen[0];
  const text = sequence
    ? "按顺序可以做 " +
      chosen.length +
      " 项，共 " +
      sum +
      " 分钟，余下 " +
      (minutes! - sum) +
      " 分钟。" +
      (chosen.length < count ? "剩余时间放不下更多整项。" : "")
    : !minutes && !light && !preference
      ? "先从这" +
        (chosen.length === 1 ? "一" : "两") +
        "项里选一项。告诉我可用时间，还能按时长筛选。"
      : "建议先做「" +
        label(first.title) +
        "」，预计 " +
        first.plannedMinutes +
        " 分钟。" +
        (minutes
          ? "做完还剩 " + (minutes - first.plannedMinutes) + " 分钟。"
          : "") +
        (chosen.length > 1 ? "第二项是备选，两项不用一起做。" : "");
  const duplicate = chosen.some((t) =>
    available.some((u) => u.id !== t.id && t.title === u.title),
  );
  const groups = duplicate ? await api.listCollections() : [];
  return {
    text,
    plan,
    tasks: {
      total: chosen.length,
      caption: sequence ? "建议顺序" : "可选待办",
      rows: chosen.map(({ id, title, plannedMinutes, collectionId }) => ({
        id,
        title,
        plannedMinutes,
        collectionId,
        group: duplicate
          ? collectionId == null
            ? "未分组"
            : (groups.find((g) => g.id === collectionId)?.name ?? "集合不可用")
          : undefined,
      })),
    },
  };
}

function normalized(raw: string) {
  return raw
    .trim()
    .replace(/[０-９]/g, (c) => c.normalize("NFKC"))
    .replace(/[，。！!？?]$/, "");
}

export function isReplacement(raw: string) {
  const q = normalized(raw);
  return /^(?:换一(?:个|项)|换个推荐|跳过(?:第[一二三四五1-5][个项]|这项)|不想做第[一二三四五1-5][个项])$/.test(
    q,
  );
}

async function coach(
  raw: string,
  cmd: Intent,
  at: number,
  ctx: Context | undefined,
  api: Reader,
  options: CoachOptions,
): Promise<Reply | undefined> {
  const q = normalized(raw);
  if (cmd.kind === "encourage") {
    return {
      text: /累|学不动|没力气/.test(q)
        ? "累了就先歇一会儿。回来时，读一小段，或者只做第一题就好。"
        : /拖延|没开始|什么都没做/.test(q)
          ? "现在开始也来得及。先把书翻到要读的那一页，下一步等会儿再想。"
          : "不用一次做完。挑一件小事，给自己五分钟，之后再决定要不要继续。",
    };
  }
  if (isReplacement(raw)) {
    if (ctx && ctx.turns >= 6)
      return { text: "建议已到对话轮数上限，请重新告诉我时间和偏好。" };
    const plan = followup(q, ctx);
    return plan
      ? arrange(api, plan)
      : { text: "没有可替换的有效建议，请重新告诉我能用多少分钟。" };
  }
  if (cmd.kind === "plan") {
    const count = q.match(/([一二两三四五六七八九十\d]+)项/);
    const n = !count
      ? 1
      : /^\d+$/.test(count[1])
        ? Number(count[1])
        : count[1].length === 1
          ? "零一二三四五".indexOf(count[1].replace("两", "二"))
          : -1;
    if (n < 1 || n > 5) return { text: "一次可以安排 1 到 5 项，请确认项数。" };
    const preferences = [
      ...q.matchAll(/(?:优先(?:做)?|先做)\s*([^,，。！!?？]+)/g),
    ];
    const preference = preferences[0]?.[1].trim();
    const exclude = q
      .match(/(?:不想做|不要做|别推荐|不要推荐|跳过)\s*([^,，。！!?？]+)/)?.[1]
      .trim();
    if (
      preferences.length > 1 ||
      (q.match(/不想|不要|别推荐|跳过|排除/g)?.length ?? 0) > 1 ||
      (!preference && /优先|先做/.test(q)) ||
      (!exclude && /不想|不要|别|跳过|排除/.test(q))
    )
      return { text: "请说明一个优先或跳过的待办名称。" };
    return arrange(api, {
      minutes: cmd.minutes,
      light: !!cmd.light,
      count: n,
      preference,
      exclude,
      skipped: [],
    });
  }
  const distribution =
    /^(?:请|帮我)?(?:看看|查一下|查看)?(?:今天|今日|近七天|近7天|最近七天|最近7天)?的?(?:各科时长|集合分布|学习分布)$/.test(
      q,
    );
  const compare =
    /^(?:看看)?(?:近七天|近7天|最近七天|最近7天)(?:的)?(?:学习)?(?:趋势|变化|对比)$/.test(
      q,
    );
  if (distribution || compare || cmd.kind === "recap" || cmd.kind === "week") {
    return review(
      api,
      at,
      options,
      cmd.kind === "week" || /(七|7)天/.test(q),
      distribution,
      compare,
    );
  }
}

export function currentPlan(ctx:Context|undefined, owner:string, now:number) {
  return ctx && owner && owner===ctx.owner && now>=ctx.at && now-ctx.at<900000 ? ctx : undefined
}

export async function suggest(raw:string, owner:string, ctx:Context|undefined, api:Reader, options:CoachOptions) {
  const q=normalized(raw)
  const at=options.clock()
  const prior=currentPlan(ctx,owner,at)
  const replace=isReplacement(q)
  const light=/累|学不动|轻松|没力气/.test(q)
  const plan=/推荐|安排|挑一|我有|待办|优先|先做/.test(q) && !/(倒数|倒计时|提醒)/.test(q)
  const recap=/复盘|总结|学了多久|学了多少|学习进度|今日进度|今天进度|今天学了/.test(q)
  const weekly=/(七|7)天/.test(q)
  const kind=replace?'unknown':recap?(weekly?'week':'recap'):plan?'plan':
    /鼓励|学不动|加油|好累|拖延/.test(q)?'encourage':'unknown'
  let minutes:number|undefined
  if(kind==='plan'){
    const values=[...q.matchAll(/(\d+)\s*分钟/g)]
    if(/\d+\s*[-至到~]\s*\d+/.test(q)||values.length>1 || /小时|半天|[.负\-]\s*\d+\s*分钟/.test(q) || (q.includes('分钟')&&!values.length))
      return {reply:{text:'请用一个整数告诉我总共能用多少分钟。'} as Reply,context:undefined}
    if(values.length) {
      minutes=Number(values[0][1])
      if(!Number.isSafeInteger(minutes)||minutes<1)
        return {reply:{text:'可用时间需要至少 1 分钟。'} as Reply,context:undefined}
    }
  }
  const reply=await coach(q,{kind,light,minutes},at,prior,api,options)
  const context=reply?.plan && reply.tasks ? {
    plan:reply.plan, choices:reply.tasks.rows, owner,
    at:replace && prior?prior.at:at, turns:replace && prior?prior.turns+1:1
  } : undefined
  return {reply,context}
}
