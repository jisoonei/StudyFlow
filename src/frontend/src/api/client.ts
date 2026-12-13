// API 客户端：按 VITE_USE_MOCK 在「内存 Mock」与「FastAPI 后端」之间切换。
import { getToken, notifyUnauthorized, shouldHandleUnauthorized } from "../lib/authToken";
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

const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

// 后端地址：默认同源 /api；跨域部署时用 VITE_API_BASE 指向 API 域名（如 https://api.example.com）
const API_BASE = (import.meta.env.VITE_API_BASE ?? "").trim().replace(/\/+$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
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
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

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
    request<Task[]>(`/tasks${status ? `?status=${status}` : ""}`),
  createTask: (input: TaskInput) =>
    request<number>("/tasks", { method: "POST", body: JSON.stringify(input) }),
  updateTask: (taskId, patch: TaskPatch) =>
    request<Task>(`/tasks/${taskId}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  deleteTask: (taskId) => request<void>(`/tasks/${taskId}`, { method: "DELETE" }),
  completeTask: (taskId, actualSeconds) =>
    request<Task>(`/tasks/${taskId}/complete`, {
      method: "POST",
      body: JSON.stringify({ actualSeconds }),
    }),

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
  getSessions: () => request<Session[]>("/sessions"),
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
  todo:()=>request<Task[]>("/tasks?status=todo",options()),
};
