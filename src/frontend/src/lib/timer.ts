/** 计时器共享工具：学习计划任务计时与开始专注计时共用。 */

import { getActiveAccount } from "./account";

export type ActiveTimerKind = "focus" | "task";

// 每个账号各自最多一个计时器；切换账号不互相阻塞，也不复用对方的占用。
const claims = new Map<string, ActiveTimerKind>();

function accountKey(): string {
  return getActiveAccount() ?? "";
}

/** 尝试为当前账号占用计时器；该账号已有计时占用时返回 false。 */
export function claimTimer(kind: ActiveTimerKind): boolean {
  const key = accountKey();
  if (claims.has(key)) return false;
  claims.set(key, kind);
  return true;
}

/** 释放当前账号的计时器（仅在持有者结束时调用）。 */
export function releaseTimer(kind: ActiveTimerKind): void {
  const key = accountKey();
  if (claims.get(key) === kind) claims.delete(key);
}

/** 当前账号占用计时器的类型，null 表示空闲。 */
export function getActiveTimer(): ActiveTimerKind | null {
  return claims.get(accountKey()) ?? null;
}

/** 累计秒数 = 已落盘的累计 + 当前进行段（resumedAt 到现在）。resumedAt 为 null 表示暂停中。 */
export function elapsedOf(
  accumulatedSec: number,
  resumedAt: number | null,
): number {
  return Math.floor(
    accumulatedSec + (resumedAt ? (Date.now() - resumedAt) / 1000 : 0),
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
