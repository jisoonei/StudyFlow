/** 倒数日本机缓存，按登录账号隔离，由 organizer 同步。 */

import { accountScopedKey } from "./account";

export interface ExamCountdown {
  id: string;
  name: string; // 如「期末考试」「考研」
  date: string; // YYYY-MM-DD
}

// 旧键 studyneko_exam_countdowns 无账号归属，保留原样不读取、不迁移。
const STORAGE_BASE_KEY = "studyflow:exam-countdowns:v2";

export function countdownsStorageKey(): string | null {
  return accountScopedKey(STORAGE_BASE_KEY);
}

export function loadCountdowns(): ExamCountdown[] {
  const key = countdownsStorageKey();
  if (!key) return [];
  try {
    const value:unknown=JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value)?value.filter((x):x is ExamCountdown=>!!x&&typeof x.id==="string"&&typeof x.name==="string"&&typeof x.date==="string"):[];
  } catch {
    return [];
  }
}

export function saveCountdowns(list: ExamCountdown[]) {
  const key = countdownsStorageKey();
  if (!key) return;
  localStorage.setItem(key, JSON.stringify(list));
  window.dispatchEvent(new Event("studyflow:organizer-change"));
}

/** 距今天的天数（按当天 0 点起算；过去日期为负）。 */
export function daysLeft(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}
