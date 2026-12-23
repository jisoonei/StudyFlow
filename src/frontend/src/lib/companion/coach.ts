import type { Api, Task } from "../../api/types";
import {
  buildDashboardAnalytics,
  isValidEvent,
  local,
  STUDY_TIME_ZONE,
} from "../dashboardAnalytics";
import type { snapshot } from "../timerRecovery";
import type { Intent } from "./parse";
import type { Context, Reply } from "./resolve";

type Reader = Pick<
  Api,
  "getTasks" | "getSessions" | "getSubjects" | "listCollections"
>;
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

const time = new Intl.DateTimeFormat("zh-CN", {
  timeZone: STUDY_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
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
      : api.getTasks().then((rows) => ({ rows, readAt: options.clock() })),
    distribution ? api.listCollections() : undefined,
  ]);
  // The sessions API defines timestamp as the event date, including corrections.
  const events = sessions
    .map((s) => ({
      ...s,
      occurredAt: s.timestamp,
    }))
    .filter((s) => isValidEvent(s, at));
  const report = buildDashboardAnalytics(
    events,
    taskSnapshot?.rows ?? [],
    [],
    at,
  );
  const total = week
    ? report.trend.reduce((n, d) => n + d.minutes, 0)
    : report.todayMinutes;
  const scope = week ? "近七天" : "今天";
  const stamp = "截至北京时间 " + time.format(at);
  const start = week ? report.trend[0].date : report.today;
  if (subjects) {
    const names = new Map(subjects.map((s) => [s.id, s.name]));
    const buckets = new Map<number | null, number>();
    for (const e of events) {
      if (local(e.timestamp).day < start) continue;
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
    const days = report.trend.filter((d) => d.minutes > 0).length;
    let detail = "";
    if (compare) {
      // Compare two seven-calendar-day slices ending at the same Beijing time.
      // Without an event predating both windows, account coverage is unknown.
      const end = at - 7 * dayMs;
      const since = Date.parse(start + "T00:00:00+08:00") - 7 * dayMs;
      if (!events.some((e) => e.timestamp <= since))
        detail = "较早的记录不足，暂不比较。";
      else {
        const previous = events.reduce(
          (n, e) =>
            e.timestamp >= since && e.timestamp <= end ? n + e.duration : n,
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
  const next = clock
    ? (total ? "" : "今天还没有已保存的记录。") + clock
    : total === 0
      ? "今天还没有已保存的记录。想开始时，可以先专注 5 分钟。"
      : pending
        ? "还有待办。告诉我剩余时间，我帮你挑一项。"
        : "可以写下一句今天最想记住的内容。";
  const note =
    stamp + "。任务列表读取于 " + time.format(tasks.readAt) + "。" + next;
  return {
    text: "今日学习小结",
    recap: { minutes: total, done: report.plan.done, pending, note },
  };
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
  const rows = await api.getTasks("todo");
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
  if (minutes || light)
    pool.sort(
      (a, b) => (light ? 1 : -1) * (a.plannedMinutes - b.plannedMinutes),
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

export async function coach(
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
    if (ctx && ctx.turns >= 5)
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
