/** 计时器共享工具：学习计划任务计时与开始专注计时共用。 */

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
