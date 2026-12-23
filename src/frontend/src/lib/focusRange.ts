import { dateKey } from "./calendar";
import { isValidEvent, type EventRow } from "./dashboardAnalytics";

export function validRecords<T extends EventRow>(rows: T[], now: number) {
  return rows.filter(row => isValidEvent(row, now))
    .map(row => ({ ...row, timestamp: row.occurredAt ?? row.timestamp }));
}

export function focusRange(rows: EventRow[], from: string, to: string) {
  const days = 1 + (Date.parse(to) - Date.parse(from)) / 86400000;
  if (!Number.isInteger(days) || days < 1) return null;
  const active = new Set<string>();
  const groups = new Map<number | null, number>();
  let total = 0, count = 0;
  for (const row of rows) {
    const day = dateKey(row.timestamp);
    if (day < from || day > to) continue;
    active.add(day);
    count++;
    total += row.duration;
    const id = row.collectionId ?? null;
    groups.set(id, (groups.get(id) ?? 0) + row.duration);
  }
  return { days, active: active.size, count, total, average: total / days,
    activeAverage: active.size ? total / active.size : null,
    groups: Array.from(groups).sort((a,b) => b[1]-a[1]) };
}
