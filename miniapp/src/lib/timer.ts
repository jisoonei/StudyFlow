// 计时器共享工具：专注计时与关联任务计时共用。
// 与网页端 F2-MOBILE-02 同语义：每个账号各自最多一个计时器，切换账号不互相阻塞，
// 也不复用对方的占用。运行时长由「已落盘累计 + 恢复段墙钟」计算，后台不跑 interval。

import { snapshot } from './timerRecovery'

export type ActiveTimerKind = 'focus' | 'task'

// 内存互斥：快照本身是持久化互斥源，claims 仅用于同步启动时的临时占用。
const claims = new Map<string, ActiveTimerKind>()

function ownerKey(owner: string | null): string {
  return owner ?? ''
}

/** 尝试为指定账号占用计时器；该账号已有计时（快照或占用）时返回 false。 */
export function claimTimer(kind: ActiveTimerKind, owner: string | null): boolean {
  if (getActiveTimer(owner)) return false
  claims.set(ownerKey(owner), kind)
  return true
}

/** 释放指定账号的计时器（仅在持有者结束时调用）。 */
export function releaseTimer(kind: ActiveTimerKind, owner: string | null): void {
  const key = ownerKey(owner)
  if (claims.get(key) === kind) claims.delete(key)
}

/** 指定账号占用计时器的类型，null 表示空闲。 */
export function getActiveTimer(owner: string | null): ActiveTimerKind | null {
  return snapshot(owner)?.kind ?? claims.get(ownerKey(owner)) ?? null
}

/** 保存失败后的恢复：先确认该账号仍空闲并重新占用互斥，成功后才允许写入。
 * 返回 false 表示已开始新计时，调用方不得写入，避免覆盖新计时或双计时并存。 */
export function restoreTimerIfIdle(
  kind: ActiveTimerKind,
  owner: string | null,
  hasTimer: () => boolean,
  write: () => void
): boolean {
  if (hasTimer()) return false
  if (!claimTimer(kind, owner)) return false
  write()
  return true
}

/** 累计秒数 = 已落盘的累计 + 当前进行段（resumedAt 到现在）。resumedAt 为 null 表示暂停中。 */
export function elapsedOf(accumulatedSec: number, resumedAt: number | null): number {
  return Math.floor(accumulatedSec + (resumedAt ? Math.max(0, Date.now() - resumedAt) / 1000 : 0))
}

/** 秒数 -> 时钟显示，超过 1 小时显示 H:MM:SS，否则 MM:SS。 */
export function formatClock(totalSec: number): string {
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const mm = m.toString().padStart(2, '0')
  const ss = s.toString().padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** 生成幂等键：重试保存时复用，避免重复记录。 */
export function makeClientId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (c && typeof c.randomUUID === 'function') {
    try {
      return c.randomUUID()
    } catch {
      // 某些受限制环境不可用，走回退
    }
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
