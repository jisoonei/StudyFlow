import { distribution } from "./focusItems";
import { dateKey } from "./calendar";
import { isValidEvent, type EventRow } from "./dashboardAnalytics";

export function validRecords<T extends EventRow>(rows: T[], now: number) {
  return rows.filter(row => isValidEvent(row, now))
    .map(row => ({ ...row, timestamp: row.occurredAt ?? row.timestamp }));
}

export function focusRange(rows: EventRow[], from: string, to: string, subjects?: {id:number;name:string}[], tasks?: {id:number;title:string}[]) {
  const days = 1 + (Date.parse(to) - Date.parse(from)) / 86400000;
  if (!Number.isInteger(days) || days < 1) return null;
  const active = new Set<string>();
  const selected: EventRow[] = [];
  let total = 0, count = 0;
  for (const row of rows) {
    const day = dateKey(row.timestamp);
    if (day < from || day > to) continue;
    active.add(day);
    count++;
    total += row.duration;
    selected.push(row);
  }
  return { days, active: active.size, count, total, average: total / days,
    activeAverage: active.size ? total / active.size : null,
    groups: distribution(selected,subjects,tasks) };
}
