import { coach, type CoachOptions, type Plan } from "./coach";
import type { Api, Task } from "../../api/types";
import { buildDashboardAnalytics } from "../dashboardAnalytics";
import { parse, type Prefill, type TaskDraft } from "./parse";

export type Preview = Pick<
  Task,
  "id" | "title" | "plannedMinutes" | "collectionId"
> & { group?: string };
export type Reply = {
  text: string;
  plan?: Plan;
  tasks?: { rows: Preview[]; total: number; caption?: string };
  recap?: { minutes: number; done: number; pending: number; note?: string };
  draft?: Prefill;
  pending?: TaskDraft;
  page?: "plan" | "focus" | "history";
};

export type Context = {
  at: number;
  owner: string;
  turns: number;
  draft?: TaskDraft;
  plan?: Plan;
  choices?: Preview[];
  fromCreation?: boolean;
};

export function current(
  context: Context | undefined,
  owner: string,
  now: number,
) {
  return context &&
    context.owner === owner &&
    context.turns < 6 &&
    now >= context.at &&
    now - context.at < 900_000
    ? context
    : undefined;
}

export function sameTask(a: Preview, b: Task) {
  return (
    b.status === "todo" &&
    a.id === b.id &&
    a.title === b.title &&
    a.plannedMinutes === b.plannedMinutes &&
    a.collectionId === b.collectionId
  );
}

type Reader = Pick<
  Api,
  "getTasks" | "listCollections" | "getSubjects" | "getSessions"
>;
type Active = "task" | "focus" | null;
const busy = (active: Active): Reply => ({
  text: "已有计时，请先回到原计时页面。",
  page: active === "task" ? "plan" : "focus",
});

// Only expose reads to the interpreter. The page owns every explicit click.
export async function resolve(
  raw: string,
  now: Date,
  ctx: Context | undefined,
  api: Reader,
  active: Active,
  options?: CoachOptions,
): Promise<Reply | undefined> {
  const cmd = parse(raw, now, ctx?.draft);
  if (options) {
    const insight = await coach(raw, cmd, +now, ctx, api, options);
    if (insight) return insight;
  }
  switch (cmd.kind) {
    case "ask":
    case "decline":
      return { text: cmd.text };
    case "cancel":
      return { text: "已放下这次对话中的选择。原有任务和计时没有改变。" };
    case "encourage":
      return { text: "可以先做很小的一步。今天想挑个短任务，还是先歇一会儿？" };
    case "method":
      return {
        text: "合上资料，用自己的话讲一遍。卡住的地方做个标记，再对照原文补上。",
      };
    case "fallback":
      return;
    case "pause":
    case "resume":
    case "end":
      return active ? busy(active) : { text: "本机没有可操作的计时。" };
    case "open":
      return active
        ? busy(active)
        : { text: "准备好后，在专注页开始吧。", page: "focus" };
    case "focus":
      if (active) return busy(active);
      return {
        text:
          (cmd.minutes ? cmd.minutes + " 分钟倒计时" : "正计时") +
          "，请到专注页确认开始。",
        draft: cmd,
      };
    case "reminder": {
      const day = cmd.date ?? "每周" + "一二三四五六日"[cmd.weekday!];
      return {
        text:
          day +
          " " +
          cmd.time +
          "（本机时间）提醒你「" +
          cmd.title +
          "」。请在提醒页确认保存，仅限本机。",
        draft: cmd,
      };
    }
    case "subjects": {
      const rows = await api.listCollections();
      return {
        text: rows.length
          ? "你的集合有 " + rows.map((x) => x.name).join("、") + "。"
          : "目前还没有集合。",
      };
    }
    case "recap":
    case "week": {
      const [sessions, tasks] = await Promise.all([
        api.getSessions(),
        cmd.kind === "week" ? [] : api.getTasks(),
      ]);
      const report = buildDashboardAnalytics(sessions, tasks, [], +now);
      if (cmd.kind === "week") {
        const minutes = report.trend.reduce((n, day) => n + day.minutes, 0);
        return {
          text: "近七天（含今天，北京时间）共记录 " + minutes + " 分钟。",
          page: "history",
        };
      }
      return {
        text: "今日学习小结",
        recap: {
          minutes: report.todayMinutes,
          done: report.plan.done,
          pending: tasks.filter((t) => t.status === "todo").length,
        },
      };
    }
  }

  if (cmd.kind === "task") {
    if (!cmd.title) return { text: "待办叫什么？请一起告诉我名称和预计时长。" };
    if (!cmd.minutes)
      return {
        text: "「" + cmd.title + "」预计多久？可以回复“30 分钟”。",
        pending: cmd,
      };
    if (cmd.thenStart && active)
      return { text: "已有计时。要仅添加待办吗？请重新说明任务名和时长。" };
  }
  if (cmd.kind === "pick" && active) return busy(active);
  if (
    cmd.kind === "pick" &&
    cmd.position !== undefined &&
    !ctx?.choices?.[cmd.position - 1]
  )
    return { text: "这个序号没有有效的候选项，请重新查看待办。" };
  const rows = (await api.getTasks("todo")).filter((t) => t.status === "todo");
  let list = rows;
  let text = "请选择一项待办。点击「开始」才会计时。";
  if (cmd.kind === "task" && cmd.minutes) {
    list = rows.filter((t) => t.title.trim() === cmd.title);
    if (!list.length)
      return {
        text:
          "「" +
          cmd.title +
          "」预计 " +
          cmd.minutes +
          " 分钟。请在计划页确认保存。" +
          (cmd.thenStart ? "保存后再点「开始」。" : ""),
        draft: { ...cmd, minutes: cmd.minutes },
        pending: cmd,
      };
    text = "已有同名待办。可以使用已有任务，另建请到计划页确认。";
  } else if (cmd.kind === "pick") {
    if (cmd.position !== undefined) {
      const previous = ctx!.choices![cmd.position - 1];
      list = rows.filter((t) => sameTask(previous, t));
      if (!list.length)
        return { text: "该待办已变更，请重新查看列表。", page: "plan" };
    } else {
      const name = cmd.title!;
      list = rows.filter((t) => t.title.trim() === name);
      if (!list.length) {
        list = rows.filter((t) => t.title.includes(name));
        text = "没有完全相同的名称，请确认你想选哪项。";
      }
      if (!list.length)
        return {
          text: "没有找到对应的待办，请在计划页核对名称。",
          page: "plan",
        };
    }
    if (list.length > 1) text = "匹配到多项待办，请根据集合和时长选择。";
  } else if (cmd.kind === "tasks" && cmd.ungrouped) {
    list = rows.filter((t) => t.collectionId == null);
  } else if (cmd.kind === "plan" && cmd.minutes && rows.length) {
    const limit = cmd.minutes;
    list = rows
      .filter((t) => t.plannedMinutes > 0 && t.plannedMinutes <= limit)
      .sort(
        (a, b) => (cmd.light ? 1 : -1) * (a.plannedMinutes - b.plannedMinutes),
      );
    if (!list.length)
      return {
        text: "没有能在 " + limit + " 分钟内完成的待办。可以先做一次独立专注。",
        page: "focus",
      };
    text =
      "建议先做「" +
      list[0].title +
      "」，预计 " +
      list[0].plannedMinutes +
      " 分钟。以下是备选，每次选一项就好。";
    list = list.slice(0, 2);
  }
  const visible = list.slice(0, 5);
  const duplicate = visible.some((t) =>
    list.some((other) => other.id !== t.id && other.title === t.title),
  );
  const groups = duplicate ? await api.listCollections() : [];
  const previews = visible.map(
    ({ id, title, plannedMinutes, collectionId }) => ({
      id,
      title,
      plannedMinutes,
      collectionId,
      group: duplicate
        ? (groups.find((g) => g.id === collectionId)?.name ?? "未分组")
        : undefined,
    }),
  );
  return {
    text: list.length ? text : "目前没有符合条件的待办。",
    tasks: { total: list.length, rows: previews },
  };
}
