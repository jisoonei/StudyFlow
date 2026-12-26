import { getActiveAccount } from "./account";

// 一个账号一个槽位。只在状态切换时写入，运行时长由恢复时间计算。
export interface ClockState {
  accumulatedSec: number;
  resumedAt: number | null;
}
export interface FocusTimer extends ClockState {
  mode: "free" | "recite" | "problems" | "mock";
  description: string;
  subjectId?: number | null;
  collectionId?: number | null;
  targetSec: number | null;
  clientId: string;
}
export interface RunningTimer extends ClockState {
  taskId: number;
  roundId?: string;
  retryOnly?: boolean;
}
type Snapshot = { kind: "focus"; timer: FocusTimer } | { kind: "task"; timer: RunningTimer };
const prefix = "studyflow:timer:v1:";
const fallback = new Map<string, string | null>();
const pending = new Map<string, string>();

function read(owner: string): string | null {
  if (fallback.has(owner)) return fallback.get(owner) ?? null;
  try {
    return window.localStorage.getItem(prefix + encodeURIComponent(owner));
  } catch {
    return null;
  }
}

function write(owner: string, raw: string | null) {
  try {
    const key = prefix + encodeURIComponent(owner);
    if (raw === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, raw);
    fallback.delete(owner);
  } catch {
    const firstFailure = !fallback.has(owner);
    fallback.set(owner, raw);
    if (firstFailure && typeof window !== "undefined" && window.dispatchEvent) {
      window.dispatchEvent(new Event("studyflow:timer-storage-error"));
    }
  }
}

function positive(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n > 0;
}

export function snapshot(owner: string | null): Snapshot | null {
  if (!owner) return null;
  const raw = read(owner);
  if (!raw || pending.get(owner) === raw) return null;
  try {
    const value = JSON.parse(raw) as Snapshot;
    const t = value.timer;
    if (!Number.isSafeInteger(t.accumulatedSec) || t.accumulatedSec < 0 ||
        !(t.resumedAt === null || positive(t.resumedAt))) return null;
    if (value.kind === "task") return positive(value.timer.taskId) ? value : null;
    if (value.kind !== "focus") return null;
    const f = value.timer;
    if (f.subjectId != null && !positive(f.subjectId)) return null;
    if (f.collectionId != null && !positive(f.collectionId)) return null;
    if (typeof f.description !== "string" || typeof f.clientId !== "string" || !f.clientId ||
        !["free", "recite", "problems", "mock"].includes(f.mode) ||
        !(f.targetSec === null || positive(f.targetSec))) return null;
    return value;
  } catch {
    return null;
  }
}

export function storeTimer(owner: string | null, value: Snapshot | null) {
  if (owner) write(owner, value ? JSON.stringify(value) : null);
}

// 请求在途时本页仍可开始新计时。页面被回收后，旧请求按暂停状态恢复，等待手动重试。
// 只清除本次写入的快照，迟到的回包不能清除新计时。
export function checkpoint(owner: string | null, value: Snapshot) {
  if (!owner) return () => {};
  const raw = JSON.stringify(value);
  pending.set(owner, raw);
  write(owner, raw);
  return () => {
    if (pending.get(owner) !== raw) return;
    pending.delete(owner);
    if (read(owner) === raw) write(owner, null);
  };
}

export function watchTimer(refresh: () => void) {
  const sync = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith(prefix)) refresh();
  };
  window.addEventListener("storage", sync);
  window.addEventListener("pageshow", refresh);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener("pageshow", refresh);
  };
}

// 支持 Web Locks 时将多个标签页的检查和启动串行化；旧内核仍同步检查共享快照。
export async function startExclusive(start: () => boolean): Promise<boolean> {
  const owner = getActiveAccount();
  if (!owner) return false;
  if (!globalThis.navigator?.locks) return start();
  return navigator.locks.request(prefix + encodeURIComponent(owner),
    () => getActiveAccount() === owner && start());
}

// Actions that require a durable receipt must never fall back to memory or
// overwrite a hidden checkpoint. Compare again inside the shared start lock.
export function replaceDurableTimer(owner: string, before: Snapshot | null, after: Snapshot) {
  if (pending.has(owner) || fallback.has(owner) || getActiveAccount() !== owner) return false;
  const key = prefix + encodeURIComponent(owner);
  if (window.localStorage.getItem(key) !== (before ? JSON.stringify(before) : null)) return false;
  const raw = JSON.stringify(after);
  window.localStorage.setItem(key, raw);
  return JSON.stringify(snapshot(owner)) === raw;
}
