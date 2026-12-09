/** 考试倒计时：本地存储（localStorage），不进后端。 */

export interface ExamCountdown {
  id: string;
  name: string; // 如「期末考试」「考研」
  date: string; // YYYY-MM-DD
}

const STORAGE_KEY = "studyneko_exam_countdowns";

export function loadCountdowns(): ExamCountdown[] {
  try {
    const value:unknown=JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(value)?value.filter((x):x is ExamCountdown=>!!x&&typeof x.id==="string"&&typeof x.name==="string"&&typeof x.date==="string"):[];
  } catch {
    return [];
  }
}

export function saveCountdowns(list: ExamCountdown[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

/** 距今天的天数（按当天 0 点起算；过去日期为负）。 */
export function daysLeft(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}
