/** 计时器共享工具：学习计划任务计时与开始专注计时共用。 */

import { snapshot } from "./timerRecovery";
import { getActiveAccount } from "./account";

export type ActiveTimerKind = "focus" | "task";

// 每个账号各自最多一个计时器；切换账号不互相阻塞，也不复用对方的占用。
const claims = new Map<string, ActiveTimerKind>();

function accountKey(account: string | null = getActiveAccount()): string {
  return account ?? "";
}

/** 尝试为指定账号（默认当前账号）占用计时器；该账号已有计时占用时返回 false。 */
export function claimTimer(kind: ActiveTimerKind, account: string | null = getActiveAccount()): boolean {
  const key = accountKey(account);
  if (getActiveTimer(account)) return false;
  claims.set(key, kind);
  return true;
}

/** 释放指定账号（默认当前账号）的计时器（仅在持有者结束时调用）。 */
export function releaseTimer(kind: ActiveTimerKind, account: string | null = getActiveAccount()): void {
  const key = accountKey(account);
  if (claims.get(key) === kind) claims.delete(key);
}

/** 指定账号（默认当前账号）占用计时器的类型，null 表示空闲。 */
export function getActiveTimer(account: string | null = getActiveAccount()): ActiveTimerKind | null {
  return snapshot(account)?.kind ?? claims.get(accountKey(account)) ?? null;
}

/** 保存失败后的恢复：先确认该账号仍空闲并重新占用互斥，成功后才允许写入。
 * 返回 false 表示已开始新计时，调用方不得写入，避免覆盖新计时或双计时并存。 */
export function restoreTimerIfIdle(
  kind: ActiveTimerKind,
  account: string | null,
  hasTimer: () => boolean,
  write: () => void,
): boolean {
  if (hasTimer()) return false;
  if (!claimTimer(kind, account)) return false;
  write();
  return true;
}

/** 累计秒数 = 已落盘的累计 + 当前进行段（resumedAt 到现在）。resumedAt 为 null 表示暂停中。 */
export function elapsedOf(
  accumulatedSec: number,
  resumedAt: number | null,
): number {
  return Math.floor(
    accumulatedSec + (resumedAt ? Math.max(0, Date.now() - resumedAt) / 1000 : 0),
  );
}

/** 秒数 -> 时钟显示，超过 1 小时显示 H:MM:SS，否则 MM:SS。 */
export function formatClock(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = m.toString().padStart(2, "0");
  const ss = s.toString().padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
