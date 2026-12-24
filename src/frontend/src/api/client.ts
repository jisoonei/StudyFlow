// API 客户端：按 VITE_USE_MOCK 在「内存 Mock」与「FastAPI 后端」之间切换。
import { getToken, notifyUnauthorized, shouldHandleUnauthorized } from "../lib/authToken";
import type { WebSummary } from "../lib/dashboardAnalytics";
import { mockApi } from "./mock";
import type {
  Api,
  AuthResult,
  Goal,
  Session,
  Stats,
  Subject,
  Task,
  TaskCollection,
  TaskInput,
  TaskPatch,
  TaskStatus,
  UserProfile,
} from "./types";

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

// 后端地址：默认同源 /api；跨域部署时用 VITE_API_BASE 指向 API 域名（如 https://api.example.com）
const API_BASE = (import.meta.env.VITE_API_BASE ?? "").trim().replace(/\/+$/, "");

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (res.status === 401) {
    // 旧请求的 401 不得登出新登录账号
    if (shouldHandleUnauthorized(token)) notifyUnauthorized();
    throw new Error(token && getToken() === token ? "登录已过期，请重新登录" : "请求已失效，请重试");
  }
  if (!res.ok) {
    let detail = `API ${init?.method ?? "GET"} ${path} -> ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // 忽略：用默认信息
    }
    throw Object.assign(new Error(detail), {status: res.status});
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const webSummaryEnabled = !USE_MOCK && import.meta.env.VITE_DASHBOARD_SUMMARY === "true";

export async function getWebSummary(signal: AbortSignal): Promise<WebSummary | null> {
  try {
    const s = await request<WebSummary>("/v1/dashboard/summary/web", {signal, cache:"no-store"});
    const natural = (n:number) => Number.isSafeInteger(n) && n >= 0;
    if (![s.asOf,s.studyDays,s.longestStreak,s.totalMinutes,s.streak].every(natural) ||
        !(s.firstDayStart === null || Number.isSafeInteger(s.firstDayStart)) ||
        !Array.isArray(s.days) || s.days.length > 93 ||
        !s.days.every(d => Number.isSafeInteger(d.dayStart) && natural(d.minutes)) ||
        !Array.isArray(s.week) || !s.week.every(b =>
          [0,6,12,18].includes(b.startHour) && natural(b.minutes) && natural(b.count) &&
          typeof b.linked === "boolean" && (b.subjectId === null || Number.isSafeInteger(b.subjectId))))
      throw new Error("首页摘要格式异常");
    return s;
  } catch (err) {
    // Only a missing endpoint permits fetching the complete legacy history.
    if (err instanceof Error && "status" in err && (err.status === 404 || err.status === 405)) return null;
    throw err;
  }
}

export const reliableWrites = !USE_MOCK && import.meta.env.VITE_RELIABLE_WRITES === "true";
const taskPath = reliableWrites ? "/v1/reliable/tasks" : "/tasks";

// Only retry a transport failure. Reuse the exact body and never switch accounts.
async function submitOnceMore<T>(path: string, payload: object): Promise<T> {
  const token = getToken();
  const init = { method: "POST", body: JSON.stringify(payload) };
  try {
    return await request<T>(path, init);
  } catch (error) {
    if (!reliableWrites || !(error instanceof TypeError) || !token || getToken() !== token) throw error;
    return request<T>(path, init);
  }
}

export const markDone = (id:number) => submitOnceMore<Task>(`/v1/tasks/${id}/mark-done`, {});
export const recordRound = (id:number, duration:number, clientId:string) =>
  submitOnceMore<number>(`/v1/tasks/${id}/sessions`, {duration,clientId});

const httpApi: Api = {
  // 认证
  login: (username, password) =>
    request<AuthResult>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  register: (username, password) =>
    request<AuthResult>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<{ username: string }>("/auth/me"),

  // 学习计划
  getTasks: (status?: TaskStatus) =>
    request<Task[]>(`${taskPath}?focus=1&includeSubject=true${status ? `&status=${status}` : ""}`),
  createTask: (input: TaskInput) =>
    submitOnceMore<number>(taskPath, reliableWrites ? { ...input, clientRequestId: input.clientRequestId ?? crypto.randomUUID() } : input),
  updateTask: (taskId, patch: TaskPatch) =>
    request<Task>(`${taskPath}/${taskId}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  deleteTask: (taskId) => request<void>(`/tasks/${taskId}`, { method: "DELETE" }),
  completeTask: (taskId, actualSeconds) =>
    submitOnceMore<Task>(`${taskPath}/${taskId}/complete`, reliableWrites
      ? { actualSeconds, clientRequestId: crypto.randomUUID() }
      : { actualSeconds }),

  listCollections: () => request<TaskCollection[]>("/collections"),
  createCollection: (name) =>
    request<number>("/collections", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  renameCollection: (collectionId, name) =>
    request<TaskCollection>(`/collections/${collectionId}`, {
      method: "PUT",
      body: JSON.stringify({ name }),
    }),
  deleteCollection: (collectionId) =>
    request<void>(`/collections/${collectionId}`, { method: "DELETE" }),

  // 学习记录
  addSession: (subjectId, duration, notes, clientId) =>
    request<number>("/sessions", {
      method: "POST",
      body: JSON.stringify({ subjectId, duration, notes, clientId }),
    }),
  getSessions: () => request<Session[]>("/sessions?focus=1"),
  deleteSession: (sessionId) =>
    request<void>(`/sessions/${sessionId}`, { method: "DELETE" }),
  updateSessionDuration: (sessionId, minutes) =>
    request<void>(`/sessions/${sessionId}/duration`, {
      method: "PUT",
      body: JSON.stringify({ duration: minutes }),
    }),

  // 旧接口
  addSubject: (name, color, dailyGoal) =>
    request<number>("/subjects", {
      method: "POST",
      body: JSON.stringify({ name, color, dailyGoal }),
    }),
  updateSubject: ({id,name,color,archived}) => request<Subject>(`/subjects/${id}`, {
    method:"PUT", body:JSON.stringify({name,color,archived}),
  }),
  getSubjects: () => request<Subject[]>("/subjects"),
  deleteSubject: (subjectId) =>
    request<void>(`/subjects/${subjectId}`, { method: "DELETE" }),

  setGoal: (dailyMinutes) =>
    request<void>("/goal", { method: "PUT", body: JSON.stringify({ dailyMinutes }) }),
  getGoal: () => request<Goal | null>("/goal"),

  getProfile: () => request<UserProfile | null>("/profile"),
  saveProfile: (input) =>
    request<void>("/profile", { method: "PUT", body: JSON.stringify(input) }),
  getStats: () => request<Stats>("/stats"),
};

export const api: Api = USE_MOCK ? mockApi : httpApi;

// B3 never posts an idempotency key to a legacy endpoint.
export type TaskReceipt = {taskId:number|null;status:"todo"|"done"|"deleted";replayed:boolean};
const path="/v1/task-requests";
const options=():RequestInit=>({cache:"no-store",signal:AbortSignal.timeout(8000),redirect:"error"});
export const taskRequests={
  supported:async()=>!USE_MOCK && (await request<{taskCreateIdempotencyV1:boolean}>(path+"/capability",options())).taskCreateIdempotencyV1===true,
  lookup:(id:string)=>request<TaskReceipt>(path,{...options(),headers:{"X-Task-Request-Id":id}}),
  create:(id:string,title:string,plannedMinutes:number)=>request<TaskReceipt>(path,{
    ...options(),method:"POST",body:JSON.stringify({clientRequestId:id,title,plannedMinutes})
  }),
  todo:()=>request<Task[]>("/tasks?includeSubject=true&status=todo",options()),
};

export const restoreTask = (task:Task) =>
  submitOnceMore<Task>(`/v1/tasks/${task.id}/restore?completedAt=${task.completedAt??0}`, {});
