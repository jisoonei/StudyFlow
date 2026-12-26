// 计时器持久化与恢复（小程序版，与网页 F2-MOBILE-02 同语义）。
// 一个账号一个槽位：只在状态切换时写入，运行时长由恢复时的墙钟差值计算。
// - snapshot 只在账号有归属时读写，未登录一律不读不写。
// - checkpoint 在请求在途时写入暂停快照，迟到的回包不会清除新计时。
// - 存储失败时回退到内存副本，并通知调用方明确提示。

import Taro from '@tarojs/taro'

export interface ClockState {
  accumulatedSec: number
  resumedAt: number | null
}

export type FocusMode = 'free' | 'recite' | 'problems' | 'mock'

export interface FocusTimer extends ClockState {
  subjectId?: number | null;
  collectionId?:number|null
  mode: FocusMode
  description: string
  targetSec: number | null // null = 不限时，正向计时
  clientId: string
}

export interface RunningTimer extends ClockState {
  taskId: number
}

type Snapshot = { kind: 'focus'; timer: FocusTimer } | { kind: 'task'; timer: RunningTimer }

const prefix = 'sf_timer:v1:'
const fallback = new Map<string, string | null>()
const pending = new Map<string, string>()

// 同实例内变更通知：写入后触发页面刷新；跨页面冷启动/重进由页面 useDidShow 重新 snapshot。
const changeListeners = new Set<() => void>()
const storageErrorListeners = new Set<() => void>()

export function onTimerChange(cb: () => void): () => void {
  changeListeners.add(cb)
  return () => changeListeners.delete(cb)
}

export function onTimerStorageError(cb: () => void): () => void {
  storageErrorListeners.add(cb)
  return () => storageErrorListeners.delete(cb)
}

function emitChange() {
  changeListeners.forEach((cb) => {
    try {
      cb()
    } catch {
      // 单个订阅异常不影响其他订阅
    }
  })
}

function emitStorageError() {
  storageErrorListeners.forEach((cb) => {
    try {
      cb()
    } catch {
      // ignore
    }
  })
}

function read(owner: string): string | null {
  if (fallback.has(owner)) return fallback.get(owner) ?? null
  try {
    const raw = Taro.getStorageSync(prefix + encodeURIComponent(owner))
    return raw && typeof raw === 'string' ? raw : null
  } catch {
    return null
  }
}

function write(owner: string, raw: string | null) {
  let failed = false
  try {
    const key = prefix + encodeURIComponent(owner)
    if (raw === null) Taro.removeStorageSync(key)
    else Taro.setStorageSync(key, raw)
    fallback.delete(owner)
  } catch {
    failed = true
    const firstFailure = !fallback.has(owner)
    fallback.set(owner, raw)
    if (firstFailure) emitStorageError()
  }
  if (!failed) emitChange()
}

function positive(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0
}

function validMode(m: unknown): m is FocusMode {
  return m === 'free' || m === 'recite' || m === 'problems' || m === 'mock'
}

/** 读取并校验快照；非法/无归属/在途已确认的快照返回 null。 */
export function snapshot(owner: string | null): Snapshot | null {
  if (!owner) return null
  const raw = read(owner)
  if (!raw || pending.get(owner) === raw) return null
  try {
    const value = JSON.parse(raw) as Snapshot
    if (!value || typeof value !== 'object') return null
    const t = value.timer as ClockState
    if (
      !Number.isSafeInteger(t.accumulatedSec) ||
      t.accumulatedSec < 0 ||
      !(t.resumedAt === null || positive(t.resumedAt))
    ) {
      return null
    }
    if (value.kind === 'task') {
      return positive((value.timer as RunningTimer).taskId) ? value : null
    }
    if (value.kind !== 'focus') return null
    const f = value.timer as FocusTimer
    if (
      (f.subjectId!=null && !positive(f.subjectId)) ||
      (f.collectionId!=null && !positive(f.collectionId)) ||
      typeof f.description !== 'string' ||
      typeof f.clientId !== 'string' ||
      !f.clientId ||
      !validMode(f.mode) ||
      !(f.targetSec === null || positive(f.targetSec))
    ) {
      return null
    }
    return value
  } catch {
    return null
  }
}

export function storeTimer(owner: string | null, value: Snapshot | null): void {
  if (owner) write(owner, value ? JSON.stringify(value) : null)
}

// 保存请求在途时保留任务归属。页面被回收后，旧请求按暂停状态恢复，等待手动重试。
// 只清除本次写入的快照，迟到的回包不能清除新计时。
export function checkpoint(owner: string | null, value: Snapshot): () => void {
  if (!owner) return () => {}
  const raw = JSON.stringify(value)
  pending.set(owner, raw)
  write(owner, raw)
  return () => {
    if (pending.get(owner) !== raw) return
    pending.delete(owner)
    if (read(owner) === raw) write(owner, null)
  }
}

// 小程序单实例，无 Web Locks；保留同名入口，直接执行启动逻辑。
export async function startExclusive(start: () => boolean): Promise<boolean> {
  return start()
}

// A save checkpoint is invisible to snapshot(), but still owns the task link.
export function focusBusy(owner:string) {
  return pending.has(owner) || snapshot(owner)!==null
}
