/** 计时器共享工具：学习计划任务计时与开始专注计时共用。 */

import { getAccountEpoch } from "./account";

export type ActiveTimerKind = "focus" | "task";

// 全局同一时间只允许一个计时器运行（计划页任务计时 / 专注页计时）；
// 归属账号变化后旧占用视为失效，不得阻塞新账号。
interface TimerClaim {
  kind: ActiveTimerKind;
  epoch: number;
}

let activeTimer: TimerClaim | null = null;

/** 尝试占用计时器；当前账号已有计时占用时返回 false。 */
export function claimTimer(kind: ActiveTimerKind): boolean {
  const epoch = getAccountEpoch();
  if (activeTimer && activeTimer.epoch === epoch) return false;
  activeTimer = { kind, epoch };
  return true;
}

/** 释放计时器（仅在持有者结束时调用）。 */
export function releaseTimer(kind: ActiveTimerKind): void {
  if (activeTimer && activeTimer.kind === kind && activeTimer.epoch === getAccountEpoch()) {
    activeTimer = null;
  }
}

/** 当前账号占用计时器的类型，null 表示空闲或占用来自其它账号。 */
export function getActiveTimer(): ActiveTimerKind | null {
  return activeTimer && activeTimer.epoch === getAccountEpoch()
    ? activeTimer.kind
    : null;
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
