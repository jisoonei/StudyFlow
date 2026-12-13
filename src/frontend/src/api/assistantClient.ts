// AI-04 isolated opt-in transport. Never call a model directly from the browser.
import { getToken, notifyUnauthorized, shouldHandleUnauthorized } from "../lib/authToken";
import { previewBooks } from "../lib/homePreview";
import type { AssistantChatRequest, AssistantMockResponse } from "./types";

export const assistantMockEnabled = import.meta.env.VITE_ASSISTANT_MOCK_ENABLED === "true"
  && import.meta.env.VITE_USE_MOCK !== "true" && previewBooks === null
  && ["localhost","127.0.0.1","[::1]"].includes(window.location.hostname);
const base = (import.meta.env.VITE_API_BASE ?? "").trim().replace(/\/+$/, "");

export class AssistantError extends Error {
  constructor(readonly status: number) { super("学习搭子请求未完成"); }
}

export function assistantRequestId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const h = Array.from(bytes, v => v.toString(16).padStart(2, "0")).join("");
  return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
}

export function assistantContextMode(text: string): "none" | "plan" | "recap" {
  // Explicit requests for one's own study data only; mentioning a topic is not consent.
  if (/^(?:看看今日进度|今日进度|今日复盘|今日学习小结|本周复盘|近七天复盘|看看本周进度)[。！？!？\s]*$/.test(text)
      || /(?:今天|今日|本周|近[七7]天).{0,16}(?:我学了多久|学了多久|学了多少|学习时长|学习进度|学习情况|学习复盘|学习小结|完成了多少)/.test(text)
      || /(?:帮我|给我).{0,12}(?:复盘|总结).{0,12}(?:学习|今天|今日|本周|近[七7]天)/.test(text)) return "recap";
  if (/^(?:帮我安排学习|学习安排|我的待办|看看待办|接下来学什么)[。！？!？\s]*$/.test(text)
      || /(?:帮我|给我).{0,16}(?:安排|规划|查看).{0,16}(?:学习|待办|任务|计划)/.test(text)
      || /(?:我|今天|今晚|明天).{0,16}(?:有哪些待办|有哪些任务|学习计划是什么)/.test(text)) return "plan";
  return "none";
}

const uuid = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const count = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const integer = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);
const label = (v: unknown): v is string => typeof v === "string" && Array.from(v).length <= 80;
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export function validateAssistantResponse(value: unknown, mode: AssistantChatRequest["contextMode"]): AssistantMockResponse {
  if (!record(value) || value.status !== "mock" || value.aiGenerated !== false ||
      !uuid(value.requestId) || typeof value.message !== "string" || value.message.length > 1000 ||
      !record(value.conversation) || !uuid(value.conversation.id) ||
      !count(value.conversation.turns) || value.conversation.turns < 1 || value.conversation.turns > 6 ||
      !count(value.conversation.expiresAt)) throw new AssistantError(502);
  const c = value.context;
  if (!mode || mode === "none") {
    if (c !== undefined) throw new AssistantError(502);
  } else {
    if (!record(c) || c.mode !== mode || !count(c.asOf) || !count(c.pending)) throw new AssistantError(502);
    if (mode === "plan") {
      if (!Array.isArray(c.tasks) || c.tasks.length > 5 || c.tasks.length > c.pending ||
          !c.tasks.every(t => record(t) && count(t.id) && t.id > 0 && label(t.title) &&
            integer(t.plannedMinutes) && (t.collectionName === null || label(t.collectionName))))
        throw new AssistantError(502);
    } else {
      if (!count(c.todayMinutes) || !count(c.weekMinutes) || !count(c.completedToday) ||
          c.todayMinutes > c.weekMinutes || !count(c.otherMinutes) ||
          typeof c.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(c.date) ||
          typeof c.windowStart !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(c.windowStart) ||
          !Array.isArray(c.subjects) || c.subjects.length > 8 ||
          !c.subjects.every(s => record(s) && (s.subjectId === null || count(s.subjectId)) &&
            (s.name === null || label(s.name)) && count(s.minutes)) ||
          c.subjects.reduce((sum: number, s: {minutes: number}) => sum+s.minutes, c.otherMinutes) !== c.weekMinutes)
        throw new AssistantError(502);
    }
  }
  return value as unknown as AssistantMockResponse;
}

export async function chatAssistant(payload: AssistantChatRequest, token: string, signal: AbortSignal) {
  if (!assistantMockEnabled || !token || getToken() !== token) throw new AssistantError(503);
  const res = await fetch(base+"/api/v1/assistant/chat", {
    method:"POST", headers:{"Content-Type":"application/json", Authorization:"Bearer "+token},
    body:JSON.stringify(payload), signal, cache:"no-store", credentials:"omit", redirect:"error",
  });
  if (getToken() !== token || signal.aborted) throw new AssistantError(499);
  if (res.status === 401) {
    if (shouldHandleUnauthorized(token)) notifyUnauthorized();
    throw new AssistantError(401);
  }
  if (!res.ok) throw new AssistantError(res.status);
  const result = validateAssistantResponse(await res.json(), payload.contextMode);
  if (getToken() !== token || signal.aborted) throw new AssistantError(499);
  if (payload.conversationId && result.conversation?.id !== payload.conversationId) throw new AssistantError(502);
  if (payload.startConversation && result.conversation?.id !== result.requestId) throw new AssistantError(502);
  return result;
}

export async function clearAssistantConversation(id: string, token: string): Promise<void> {
  if (!assistantMockEnabled || !uuid(id) || !token || getToken() !== token) return;
  try {
    await fetch(base+"/api/v1/assistant/conversations/"+id, {
      method:"DELETE", headers:{Authorization:"Bearer "+token}, cache:"no-store",
      credentials:"omit", redirect:"error",
    });
  } catch { /* Server session is bounded and expires; never retry automatically. */ }
}
