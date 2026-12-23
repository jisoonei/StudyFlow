import { accountScopedKey } from "./account";

export const DAYS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"] as const;
export type Day = (typeof DAYS)[number];
export const FOCUS_MODES = {free:"自由专注",recite:"背诵",problems:"刷题",mock:"真题模拟"} as const;
export type ReminderFocusMode = keyof typeof FOCUS_MODES;
export type ReminderLink =
  | {kind:"task"; taskId:number; owner:string}
  | {kind:"focus"; mode:ReminderFocusMode; minutes:number|null; description:string}
  | {kind:"exam"; examId:string};
export type ReminderDraftRequest = {link:ReminderLink; title:string};
export interface Reminder {
  id: string;
  title: string;
  time: string;
  days: Day[];
  message: string;
  enabled: boolean;
  date?: string; // YYYY-MM-DD for one-time reminders; absent = weekly
  createdAt?: number; // earliest eligible scheduled occurrence
  lastOccurrence?: number;
  pendingAt?: number;
  snoozeAt?: number;
  completedAt?: number;
  link?: ReminderLink; // Older custom reminders may have no target.
}
export const REMINDER_CHANGE = "studyflow:reminders";
// 账号级键：提醒与提醒设置按登录账号隔离。
const REMINDERS_BASE_KEY = "studyflow:reminders:v2";
const REMINDER_SETTINGS_BASE_KEY = "studyflow:reminder-settings:v2";
const REMINDER_SETTINGS_CHANGE = "studyflow:reminder-settings";
// 旧共享键 studyneko_reminders / studyflow:reminder-settings:v1 无账号归属，
// 保留原样不读取、不迁移，迁移规则待用户评审后再实施。
export type ReminderSettings = { sound: boolean };
/** 当前账号的提醒存储键；未登录返回 null。 */
export function remindersStorageKey(): string | null {
  return accountScopedKey(REMINDERS_BASE_KEY);
}
function settingsStorageKey(): string | null {
  return accountScopedKey(REMINDER_SETTINGS_BASE_KEY);
}
export function loadReminders(): Reminder[] {
  const key = remindersStorageKey();
  if (!key) return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((r): r is Reminder => !!r && typeof r.id === "string" && typeof r.title === "string" && typeof r.time === "string" && Array.isArray(r.days)) : [];
  } catch { return []; }
}
export function saveReminders(reminders: Reminder[]) {
  const key = remindersStorageKey();
  if (!key) return;
  localStorage.setItem(key, JSON.stringify(reminders));
  window.dispatchEvent(new Event(REMINDER_CHANGE));
}
export function loadReminderSettings(): ReminderSettings {
  const key = settingsStorageKey();
  if (!key) return { sound: false };
  try { return {sound: JSON.parse(localStorage.getItem(key) ?? "{}")?.sound === true}; }
  catch { return {sound:false}; }
}
export function saveReminderSettings(settings: ReminderSettings) {
  const key = settingsStorageKey();
  if (!key) return;
  localStorage.setItem(key, JSON.stringify(settings));
  window.dispatchEvent(new Event(REMINDER_SETTINGS_CHANGE));
}
export function dateKeyLocal(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
export function getCurrentDayName(): Day { return DAYS[(new Date().getDay()+6)%7]; }
export function getCurrentTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}
/** Single canonical HH:mm validator shared by the editor, picker and scheduler. */
export function isReminderTime(value: string): boolean {
  return value.length === 5 && /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
}
export function normalizeReminderTime(value: string): string | null {
  const trimmed = value.trim().replace("：", ":");
  const canonical = trimmed.length === 4 ? "0" + trimmed : trimmed;
  return isReminderTime(canonical) ? canonical : null;
}
export function occurrenceOn(r: Reminder, day: Date): number | null {
  if (!isReminderTime(r.time)) return null;
  const key = dateKeyLocal(day);
  if (r.date ? r.date !== key : !r.days.includes(DAYS[(day.getDay()+6)%7])) return null;
  const [h,m] = r.time.split(":").map(Number);
  const at = new Date(day.getFullYear(),day.getMonth(),day.getDate(),h,m,0,0);
  return Number.isFinite(at.getTime()) ? at.getTime() : null;
}
const eligible = (r: Reminder, at: number) => at >= (r.createdAt ?? 0) && at > (r.lastOccurrence ?? -1);
export function nextOccurrence(r: Reminder, now: number): number | null {
  if (!r.enabled || r.completedAt != null) return null;
  if (r.pendingAt != null) return r.pendingAt;
  if (r.snoozeAt != null) return r.snoozeAt;
  if (r.date) {
    const day = new Date(r.date+"T00:00:00");
    if (!Number.isFinite(day.getTime()) || dateKeyLocal(day) !== r.date) return null;
    const at = occurrenceOn(r,day);
    return at != null && eligible(r,at) && at >= Math.floor(now/60000)*60000 ? at : null;
  }
  for(let i=0;i<=7;i++) {
    const d = new Date(now); d.setDate(d.getDate()+i);
    const at = occurrenceOn(r,d);
    if(at != null && eligible(r,at) && at >= Math.floor(now/60000)*60000) return at;
  }
  return null;
}
/** No historical flood: legacy schedules have a five-minute initial grace;
 * newly configured schedules can recover the latest missed occurrence within 24 hours.
 * A missed older one-time plan remains visible as overdue, not silently deleted. */
export function advanceReminders(rows: readonly Reminder[], now: number) {
  const triggered: Reminder[] = [];
  const next = rows.map(r => {
    if (!r.enabled || r.completedAt != null || r.pendingAt != null) return r;
    if (r.snoozeAt != null) {
      if(r.snoozeAt > now) return r;
      const updated = {...r, pendingAt:r.snoozeAt, snoozeAt:undefined};
      triggered.push(updated); return updated;
    }
    const grace = r.createdAt == null && r.lastOccurrence == null ? 5*60000 : 86400000;
    for(let i=0;i<2;i++) {
      const d = new Date(now); d.setDate(d.getDate()-i);
      const at = occurrenceOn(r,d);
      if(at != null && eligible(r,at) && at <= now && now-at <= grace) {
        const updated = {...r,lastOccurrence:at,pendingAt:at};
        triggered.push(updated); return updated;
      }
    }
    return r;
  });
  return {rows:next,triggered};
}
export function acknowledgeReminder(r: Reminder, now: number): Reminder {
  return {...r,pendingAt:undefined,snoozeAt:undefined,...(r.date ? {completedAt:now,enabled:false}: {})};
}
export function snoozeReminder(r: Reminder, now: number, minutes=5): Reminder {
  return {...r,pendingAt:undefined,snoozeAt:now+minutes*60000};
}
export function repeatLabel(r: Reminder) {
  if(r.date) return r.date+" · 单次";
  if(DAYS.every(d=>r.days.includes(d))) return "每天";
  if(r.days.length===5 && DAYS.slice(0,5).every(d=>r.days.includes(d))) return "工作日";
  return DAYS.filter(d=>r.days.includes(d)).join("、");
}

export function validReminderLink(link: unknown): link is ReminderLink {
  if(!link || typeof link!=="object")return false;
  const x=link as Record<string,unknown>;
  if(x.kind==="task")return typeof x.taskId==="number" && Number.isSafeInteger(x.taskId) && typeof x.owner==="string" && !!x.owner;
  if(x.kind==="exam")return typeof x.examId==="string" && !!x.examId;
  return x.kind==="focus" && typeof x.mode==="string" && Object.prototype.hasOwnProperty.call(FOCUS_MODES,x.mode) &&
    (x.minutes===null || (typeof x.minutes==="number" && Number.isInteger(x.minutes) && x.minutes>=1 && x.minutes<=180)) && typeof x.description==="string";
}
export function reminderKind(r: Reminder): string {
  if(!r.link)return "自定义";
  if(!validReminderLink(r.link))return "关联异常";
  return r.link.kind==="task"?"任务":r.link.kind==="exam"?"倒数日":"专注";
}
export function reminderAction(r: Reminder): string {
  return !r.link?"知道了":!validReminderLink(r.link)?"查看提醒":r.link.kind==="task"?"前往任务":r.link.kind==="exam"?"查看倒数日":"准备专注";
}
export function nextReminder(rows: readonly Reminder[],now:number): {r:Reminder;at:number}|undefined {
  return rows.map(r=>({r,at:nextOccurrence(r,now)})).filter((x):x is {r:Reminder;at:number}=>x.at!==null)
    .sort((a,b)=>Number(b.r.pendingAt!=null)-Number(a.r.pendingAt!=null)||a.at-b.at)[0];
}
export function reminderCountdown(at:number,now:number):string {
  const m=Math.max(0,Math.ceil((at-now)/60000));
  if(!m)return "现在";
  if(m<60)return `${m} 分钟后`;
  if(m<1440)return `${Math.floor(m/60)} 小时${m%60?` ${m%60} 分钟`:""}后`;
  return `${Math.floor(m/1440)} 天${Math.floor(m%1440/60)?` ${Math.floor(m%1440/60)} 小时`:""}后`;
}
