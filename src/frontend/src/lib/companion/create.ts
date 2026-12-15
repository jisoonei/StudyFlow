import { taskRequests as service, type TaskReceipt } from "../../api/client";
import { ACTIVE_ACCOUNT_STORAGE_KEY, getActiveAccount } from "../account";
import { AUTH_TOKEN_STORAGE_KEY, getToken } from "../authToken";
import { companionActionsEnabled } from "../reminderWrite";
import { getActiveTimer } from "../timer";
import { perform, type Receipt } from "./actions";
import { durationPattern, type Prefill } from "./parse";

type Draft = Extract<Prefill, { kind: "task" }>;
type Pending = { id: string; at: number };
export const createEnabled =
  companionActionsEnabled &&
  import.meta.env.VITE_COMPANION_CREATE === "true" &&
  import.meta.env.VITE_USE_MOCK !== "true";
const slot = (owner: string) =>
  "studyflow:create:v1:" + encodeURIComponent(owner);
const uncertain: Receipt = {
  text: "还没确认是否保存。请发送“核对上次创建”，不要另建同一任务。",
  page: "plan",
};
const check: Receipt = {
  text: "请先核对待办。确认无需继续后发送“已核对并放弃重试”，不会删除已保存的任务。",
  page: "plan",
};

// Match the entire command against the parsed title and a single duration.
// Edits, quotations, questions and free-form titles stay in the prefill path.
export function explicit(raw: string, d: Draft) {
  const q = raw
    .replace(/[０-９，]/g, (x) => x.normalize("NFKC"))
    .trim()
    .replace(/\s+/g, "")
    .replace(/[。！!]$/, "");
  const name = d.title.replace(/\s+/g, "");
  if (
    d.minutes > 1440 ||
    !/^[\p{L}\d]+$/u.test(name) ||
    /如果|不要|能否|是否|可以|取消|别|提醒|开始|启动|结束|删除|修改|然后|或者|同时|再|并|以及|和|吗|呢|任务|待办|大约|大概|分钟|小时/.test(
      name,
    )
  )
    return false;
  const base =
    "^(?:请)?(?:帮我|给我)?(?:新建|创建|添加|新增|加|建|列)(?:一个|一项|一条|个|条)?(?:(?:任务|待办),?" +
    name +
    "|" +
    name +
    "的?(?:待办|任务)),?(?:预计)?(?:" +
    durationPattern +
    ")";
  const suffix = d.thenStart
    ? ",?(?:然后|并)?(?:立即|马上)?(?:开始(?:计时|专注)?|启动(?:计时)?|计时)"
    : "(?:,?(?:先别|不要|不)开始)?";
  return new RegExp(base + suffix + "$").test(q);
}
export function hasPending(owner: string) {
  try {
    return createEnabled && localStorage.getItem(slot(owner)) !== null;
  } catch {
    return false;
  }
}

export async function submit(
  owner: string,
  valid: () => boolean,
  draft?: Draft,
  retryId?: string,
  abandon = false,
): Promise<Receipt | undefined> {
  const key = slot(owner);
  const session = () =>
    valid() &&
    owner === getActiveAccount() &&
    !!getToken() &&
    localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY) === owner &&
    localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) === getToken();
  if (!createEnabled) return;
  let sent = false;
  try {
    return await navigator.locks.request(
      key,
      { ifAvailable: true },
      async (lock) => {
        if (!lock || !session())
          return {
            text: "当前操作已失效或另一页正在处理，请先核对待办。",
            page: "plan",
          };
        const raw = localStorage.getItem(key);
        if (abandon) {
          if (raw !== null) localStorage.removeItem(key);
          return { text: "已停止本机回查，未删除任何任务。" };
        }
        // A damaged marker is not evidence of an empty slot. Never allocate
        // another key until the account owner has reconciled the pending write.
        let pending: Pending | undefined;
        if (raw !== null) {
          try {
            pending = JSON.parse(raw);
          } catch {
            return check;
          }
          if (
            !pending ||
            typeof pending.id !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
              pending.id,
            ) ||
            !Number.isSafeInteger(pending.at) ||
            Date.now() - pending.at >= 86400000 ||
            pending.at > Date.now()
          )
            return check;
        }
        if (retryId && pending?.id !== retryId) return check;
        if (!pending && (!draft || retryId))
          return { text: "没有可继续的创建请求，请核对待办。", page: "plan" };
        if (pending && draft && !retryId) return uncertain;
        const id = pending?.id ?? crypto.randomUUID();
        let result: TaskReceipt | undefined;
        if (pending) {
          try {
            result = await service.lookup(id);
          } catch {
            if (!draft || retryId !== id)
              return {
                ...check,
                text: "尚未查到上次结果，未再次提交。" + check.text,
              };
          }
        }
        let start = false;
        if (!result && draft) {
          if (!session() || !(await service.supported()) || !session())
            return pending ? uncertain : undefined;
          const rows = await service.todo();
          if (!session() || localStorage.getItem(key) !== raw) return uncertain;
          if (rows.some((t) => t.title.trim() === draft.title))
            return { text: "已有同名待办，请核对后再操作。", page: "plan" };
          if (draft.thenStart && getActiveTimer())
            return { text: "已有计时，未提交。要只添加待办吗？" };
          if (pending && Date.now() - pending.at >= 86400000) return check;
          const saved = raw ?? JSON.stringify({ id, at: Date.now() });
          localStorage.setItem(key, saved);
          if (localStorage.getItem(key) !== saved || !session())
            return pending ? uncertain : undefined;
          sent = true;
          try {
            result = await service.create(id, draft.title, draft.minutes);
            start = !retryId && result.replayed === false && draft.thenStart;
          } catch {
            if (!session()) return uncertain;
            try {
              result = await service.lookup(id);
            } catch {
              return { ...uncertain, retry: { id, draft } };
            }
          }
        }
        if (!result || !session() || typeof result.replayed !== "boolean")
          return uncertain;
        if (result.status === "deleted" || result.status === "done") {
          localStorage.removeItem(key);
          return {
            text:
              result.status === "done"
                ? "上次任务已完成，不会重新启动。"
                : "上次任务已删除，不会重新创建。",
            page: "plan",
          };
        }
        const taskId = result.taskId;
        if (
          result.status !== "todo" ||
          !taskId ||
          !Number.isSafeInteger(taskId) ||
          taskId < 1
        )
          return uncertain;
        const row = (await service.todo()).find(
          (t) => t.id === taskId && t.status === "todo",
        );
        if (!session() || !row) return uncertain;
        localStorage.removeItem(key);
        const savedTask: Receipt = {
          text: "已确认待办「" + row.title + "」，本次未启动计时。",
          tasks: {
            rows: [
              {
                id: row.id,
                title: row.title,
                plannedMinutes: row.plannedMinutes,
                collectionId: row.collectionId,
              },
            ],
            total: 1,
          },
        };
        if (
          !start ||
          !draft ||
          row.title !== draft.title ||
          row.plannedMinutes !== draft.minutes ||
          row.collectionId != null ||
          row.description ||
          getActiveTimer()
        )
          return savedTask;
        const receipt = await perform(
          { kind: "existing", id: taskId },
          owner,
          session,
        );
        return receipt.navigate
          ? receipt
          : {
              ...savedTask,
              text: "已保存待办「" + row.title + "」。计时状态请到计划页核对。",
              page: "plan",
            };
      },
    );
  } catch {
    return sent || retryId || hasPending(owner) ? uncertain : undefined;
  }
}
