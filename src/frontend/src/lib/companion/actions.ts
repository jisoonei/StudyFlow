import { notificationPermission } from "../reminderNotifications";
import { companionActionsEnabled, withReminderWrite } from "../reminderWrite";
import { ACTIVE_ACCOUNT_STORAGE_KEY, getActiveAccount } from "../account";
import { AUTH_TOKEN_STORAGE_KEY, getToken } from "../authToken";
import {
  DAYS,
  loadReminders,
  nextOccurrence,
  remindersStorageKey,
  saveReminders,
  type Reminder,
} from "../reminders";
import { claimTimer, elapsedOf, releaseTimer } from "../timer";
import {
  replaceDurableTimer,
  snapshot,
  startExclusive,
} from "../timerRecovery";
import { durationPattern as duration, parse, type Prefill } from "./parse";
import type { Reply } from "./resolve";

type Action =
  | Exclude<Prefill, { kind: "task" }>
  | { kind: "existing"; id: number }
  | { kind: "pause" | "resume" };
export type Receipt = Reply & {
  retry?: { id: string; draft: Extract<Prefill, { kind: "task" }> };
  navigate?: "plan" | "focus";
};

// The read-only parser deliberately accepts partial sentences. Only a complete,
// explicit command (or a revalidated task button) may authorize a local write.
export function command(
  raw: string,
  now: Date,
  reply: Reply,
): Action | undefined {
  const q = raw
    .trim()
    .replace(/[０-９，：]/g, (ch) => ch.normalize("NFKC"))
    .replace(/[。！!]$/, "")
    .replace(/\s+/g, "");
  if (
    /[?？吗呢]|不要|别|如果|然后|再帮|能否|可否|是否|或者|还是|取消|改成|并且|同时/.test(
      q,
    )
  )
    return;
  const intent = parse(raw, now);
  if (
    intent.kind === "pause" &&
    /^(?:请|帮我)?(?:暂停(?:当前)?(?:专注|计时)?|先停一下(?:,等会继续)?)$/.test(
      q,
    )
  )
    return { kind: "pause" };
  if (
    intent.kind === "resume" &&
    /^(?:继续|恢复)(?:刚才暂停的|当前)?(?:专注|计时)$/.test(q)
  )
    return { kind: "resume" };
  if (intent.kind === "focus" && reply.draft?.kind === "focus") {
    const compact = parse(q, now);
    if (compact.kind !== "focus" || compact.minutes !== intent.minutes) return;
    const countdown = new RegExp(
      "^(?:帮我)?(?:开始|启动)?(?:(?:独立)?(?:专注|计时|倒计时)(?:" +
        duration +
        ")|一个(?:" +
        duration +
        ")的独立倒计时)(?:,现在开始)?$",
    );
    if (
      intent.minutes === null
        ? /^(开始|启动)(独立)?正计时(,不限时)?$/.test(q)
        : countdown.test(q)
    )
      return intent;
  }
  if (
    intent.kind === "reminder" &&
    reply.draft?.kind === "reminder" &&
    !/[,。;；、]|提醒|启动|开始计时|顺便|以及|并|另外|还有|的话|好不好|行不行|可以|要是|再|创建|新建|删除|调整|改为|时区|时间|纽约|伦敦|东京|北京|UTC|GMT/.test(
      intent.title,
    )
  )
    return intent;
  if (intent.kind !== "pick" || reply.tasks?.total !== 1) return;
  const row = reply.tasks.rows[0];
  if (!row) return;
  if (
    intent.position !== undefined
      ? /^开始第[一二两三四五六七八九十\d]+个吧?$/.test(q)
      : intent.title === row.title.trim() &&
        !/[,;；]|不要|不想|先别|能不能/.test(intent.title) &&
        /^(?:(?:帮我)?(?:开始|启动)(?:待办里的|任务)?#|#,开始计时)$/.test(
          q.replace(intent.title.replace(/\s+/g, ""), "#"),
        )
  )
    return { kind: "existing", id: row.id };
}

export function reminderPreview(d: Extract<Prefill, { kind: "reminder" }>) {
  const day = d.date
    ? d.date + " " + DAYS[(new Date(d.date + "T12:00:00").getDay() + 6) % 7]
    : "每" + DAYS[d.weekday!];
  return (
    day +
    " " +
    d.time +
    "（" +
    Intl.DateTimeFormat().resolvedOptions().timeZone +
    "）提醒你「" +
    d.title +
    "」，正在保存到本机。"
  );
}

function addReminder(
  d: Extract<Prefill, { kind: "reminder" }>,
  key: string,
): Receipt {
  const rows = loadReminders();
  const raw = localStorage.getItem(key);
  if (raw !== null && JSON.stringify(JSON.parse(raw)) !== JSON.stringify(rows))
    throw Error();
  const now = Date.now();
  const row: Reminder = {
    id: crypto.randomUUID(),
    title: d.title,
    time: d.time,
    days: d.date ? [] : [DAYS[d.weekday!]],
    date: d.date,
    enabled: true,
    message: "",
    createdAt: Math.floor(now / 60000) * 60000,
  };
  const at = nextOccurrence(row, now);
  if (at == null || (d.date && at <= now))
    return { text: "没有可用的提醒时间，请重新指定。" };
  if (
    rows.some(
      (r) =>
        r.enabled &&
        !r.completedAt &&
        r.title === row.title &&
        r.time === row.time &&
        r.date === row.date &&
        (row.date || r.days.includes(row.days[0])),
    )
  )
    return { text: "本机已有相同提醒，没有重复添加。" };
  saveReminders([...rows, row]);
  if (
    remindersStorageKey() !== key ||
    !loadReminders().some((r) => JSON.stringify(r) === JSON.stringify(row))
  )
    throw Error();
  return {
    text:
      "已保存到本机：" +
      (d.date ?? "每" + row.days[0]) +
      " " +
      d.time +
      " 提醒你「" +
      d.title +
      "」。请保持网页打开。" +
      (notificationPermission() === "granted"
        ? "关闭后不保证通知。"
        : "系统通知当前不可用。"),
  };
}

export async function perform(
  action: Action,
  owner: string,
  valid: () => boolean,
): Promise<Receipt> {
  const retry = { text: "暂时无法确认结果，请先到原页面核对本机状态。" };
  const expires = Date.now() + 5000;
  const validSession = () =>
    Date.now() < expires &&
    valid() &&
    owner === getActiveAccount() &&
    localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY) === owner &&
    !!getToken() &&
    localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) === getToken();
  try {
    if (!companionActionsEnabled || !navigator.locks || !validSession())
      return retry;
    if (action.kind === "reminder") {
      return await withReminderWrite((key) =>
        validSession() ? addReminder(action, key) : retry,
      );
    }
    const before = snapshot(owner);
    let result: Receipt = retry;
    await startExclusive(() => {
      if (
        !validSession() ||
        JSON.stringify(snapshot(owner)) !== JSON.stringify(before)
      )
        return false;
      if (action.kind === "existing" || action.kind === "focus") {
        if (before) {
          result = {
            text: "已有计时，请先查看原计时。",
            page: before.kind === "task" ? "plan" : "focus",
          };
          return false;
        }
        const kind = action.kind === "existing" ? "task" : "focus";
        if (!claimTimer(kind, owner)) return false;
        try {
          const clock = { accumulatedSec: 0, resumedAt: Date.now() };
          if (
            !replaceDurableTimer(
              owner,
              null,
              action.kind === "existing"
                ? { kind: "task", timer: { ...clock, taskId: action.id } }
                : {
                    kind: "focus",
                    timer: {
                      ...clock,
                      mode: "free",
                      description: "",
                      clientId: crypto.randomUUID(),
                      targetSec:
                        action.minutes === null ? null : action.minutes * 60,
                    },
                  },
            )
          )
            return false;
          result = {
            text: kind === "task" ? "已开始任务计时。" : "已开始独立专注。",
            navigate: kind === "task" ? "plan" : "focus",
          };
          return true;
        } finally {
          releaseTimer(kind, owner);
        }
      }
      if (!before) {
        result = { text: "本机没有可操作的计时。" };
        return false;
      }
      const page = before.kind === "task" ? "plan" : "focus";
      const t = before.timer;
      const elapsed = elapsedOf(t.accumulatedSec, t.resumedAt);
      if (
        before.kind === "focus" &&
        before.timer.targetSec !== null &&
        elapsed >= before.timer.targetSec
      ) {
        result = { text: "倒计时已到，请返回专注页核对记录。", page };
        return false;
      }
      const pause = action.kind === "pause";
      if (pause === (t.resumedAt === null)) {
        result = { text: pause ? "计时已经暂停。" : "计时正在进行。", page };
        return false;
      }
      const next = structuredClone(before);
      next.timer.accumulatedSec = elapsed;
      next.timer.resumedAt = pause ? null : Date.now();
      if (!replaceDurableTimer(owner, before, next)) return false;
      result = { text: pause ? "已暂停计时。" : "已继续计时。", page };
      return true;
    });
    return result;
  } catch {
    return retry;
  }
}
