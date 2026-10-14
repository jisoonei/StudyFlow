export const DAYS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"] as const;
export type Day = (typeof DAYS)[number];

export interface Reminder {
  id: string;
  title: string;
  time: string; // HH:MM
  days: Day[];
  message: string;
  enabled: boolean;
}

export const REMINDERS_STORAGE_KEY = "studyneko_reminders";

export function loadReminders(): Reminder[] {
  try {
    return JSON.parse(localStorage.getItem(REMINDERS_STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function saveReminders(reminders: Reminder[]) {
  localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(reminders));
}

const DAY_INDEX: Record<Day, number> = {
  周一: 1,
  周二: 2,
  周三: 3,
  周四: 4,
  周五: 5,
  周六: 6,
  周日: 0,
};

export function getCurrentDayName(): Day {
  const idx = new Date().getDay();
  return (DAYS.find((d) => DAY_INDEX[d] === idx) ?? "周一") as Day;
}

export function getCurrentTime(): string {
  const now = new Date();
  return `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
}
