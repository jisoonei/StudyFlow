/** StudyFlow dashboard V1: pure, shared analytics; never add task duration to sessions. */
export const STUDY_TIME_ZONE = "Asia/Shanghai";
export type EventRow = {
  id: number;
  subjectId?: number | null;
  taskId?: number | null;
  duration: number;
  timestamp: number;
  occurredAt?: number;
  deletedAt?: number | null;
};
export type TaskRow = {
  id: number;
  status: "todo" | "done";
  createdAt: number;
  completedAt?: number | null;
};
export type SubjectRow = { id: number; name: string; color: string };
const clock = new Intl.DateTimeFormat("en-CA", {
  timeZone: STUDY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});
export function local(ts: number) {
  const p = Object.fromEntries(
    clock.formatToParts(ts).map((x) => [x.type, x.value]),
  );
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
const dayMs = 86400000;
function utcDay(day: string) {
  return new Date(`${day}T00:00:00Z`).getTime();
}
function shift(day: string, n: number) {
  return new Date(utcDay(day) + n * dayMs).toISOString().slice(0, 10);
}
function monthShift(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}
function monday(day: string) {
  return shift(day, -((new Date(utcDay(day)).getUTCDay() + 6) % 7));
}
const sum = (rows: { minutes: number }[]) =>
  rows.reduce((a, r) => a + r.minutes, 0);
export function isValidEvent(e: EventRow, now: number) {
  const ts = e.occurredAt ?? e.timestamp;
  return (
    e.deletedAt == null &&
    Number.isFinite(ts) &&
    Math.abs(ts) <= 8640000000000000 &&
    ts <= now &&
    Number.isFinite(e.duration) &&
    e.duration > 0
  );
}
export function buildDashboardAnalytics(
  sessions: readonly EventRow[],
  tasks: readonly TaskRow[],
  subjects: readonly SubjectRow[],
  now = Date.now(),
) {
  const today = local(now).day,
    currentMonth = today.slice(0, 7),
    weekStart = monday(today),
    trendStart = shift(today, -6);
  const events = sessions.flatMap((e) => {
    const ts = e.occurredAt ?? e.timestamp;
    if (!isValidEvent(e, now)) return [];
    return [{ ...e, ...local(ts), minutes: e.duration }];
  });
  const daily = new Map<string, number>();
  for (const e of events) daily.set(e.day, (daily.get(e.day) ?? 0) + e.minutes);
  const week = events.filter((e) => e.day >= weekStart && e.day <= today);
  const trend = Array.from({ length: 7 }, (_, i) => {
    const date = shift(trendStart, i);
    return { date, minutes: daily.get(date) ?? 0 };
  });
  let streak = 0;
  while (daily.has(shift(today, -streak))) streak++;
  let longestStreak = 0,
    run = 0,
    previousDay = "";
  for (const day of [...daily.keys()].sort()) {
    run = previousDay && shift(previousDay, 1) === day ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    previousDay = day;
  }
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const groups = new Map<
    string,
    { key: string; name: string; minutes: number; color: string }
  >();
  const periods = [
    { name: "上午", minutes: 0, count: 0 },
    { name: "下午", minutes: 0, count: 0 },
    { name: "晚上", minutes: 0, count: 0 },
    { name: "深夜", minutes: 0, count: 0 },
  ];
  for (const e of week) {
    const s = e.subjectId == null ? undefined : subjectMap.get(e.subjectId);
    const key = s
      ? `subject:${s.id}`
      : e.subjectId != null
        ? "missing-subject"
        : e.taskId != null
          ? "task-unclassified"
          : "free";
    const name =
      s?.name ??
      (key === "missing-subject"
        ? "已删除或未知科目"
        : key === "task-unclassified"
          ? "任务学习（未归科）"
          : "自由专注");
    const group = groups.get(key) ?? {
      key,
      name,
      minutes: 0,
      color:
        s?.color ??
        (key === "free"
          ? "#CDB8F5"
          : key === "task-unclassified"
            ? "#FFD6E4"
            : "#E9E7F3"),
    };
    group.minutes += e.minutes;
    groups.set(key, group);
    const bucket =
      periods[e.hour < 6 ? 3 : e.hour < 12 ? 0 : e.hour < 18 ? 1 : 2];
    bucket.minutes += e.minutes;
    bucket.count++;
  }
  const doneToday = tasks.filter(
    (t) =>
      t.status === "done" &&
      t.completedAt != null &&
      Number.isFinite(t.completedAt) &&
      t.completedAt <= now &&
      local(t.completedAt).day === today,
  );
  const pending = tasks
    .filter((t) => t.status === "todo" && t.createdAt <= now)
    .sort((a, b) => a.createdAt - b.createdAt || a.id - b.id);
  const taskTotal = doneToday.length + pending.length;
  const earliest = [...daily.keys()].sort()[0]?.slice(0, 7) ?? currentMonth;
  const months = Array.from({ length: 3 }, (_, i) =>
    monthShift(currentMonth, -i),
  ).filter((m) => m >= earliest);
  function calendar(month: string) {
    if (!months.includes(month))
      throw new RangeError("Month outside dashboard range");
    const first = `${month}-01`,
      next = `${monthShift(month, 1)}-01`;
    const count = (utcDay(next) - utcDay(first)) / dayMs;
    const cells = Array.from({ length: count }, (_, i) => {
      const date = shift(first, i);
      const minutes = daily.get(date) ?? 0;
      return {
        date,
        day: i + 1,
        minutes,
        future: date > today,
        level:
          date > today
            ? null
            : minutes === 0
              ? 0
              : minutes < 30
                ? 1
                : minutes < 60
                  ? 2
                  : minutes < 120
                    ? 3
                    : 4,
      };
    });
    const activeDays = cells.filter((c) => c.minutes > 0).length,
      totalMinutes = sum(cells);
    return {
      month,
      offset: (new Date(utcDay(first)).getUTCDay() + 6) % 7,
      cells,
      activeDays,
      totalMinutes,
      activeDayAverage: activeDays
        ? Math.round(totalMinutes / activeDays)
        : null,
    };
  }
  const weekMinutes = sum(week);
  return {
    today,
    currentMonth,
    weekStart,
    todayMinutes: daily.get(today) ?? 0,
    weekMinutes,
    streak,
    trend,
    subjects: [...groups.values()]
      .sort((a, b) => b.minutes - a.minutes || a.key.localeCompare(b.key))
      .map((g) => ({ ...g, share: weekMinutes ? g.minutes / weekMinutes : 0 })),
    periods,
    plan: {
      done: doneToday.length,
      total: taskTotal,
      progress: taskTotal ? doneToday.length / taskTotal : null,
      doneIds: doneToday.map((t) => t.id),
      pendingIds: pending.map((t) => t.id),
    },
    milestones: [
      {
        id: "streak7",
        name: "七日不间断",
        current: Math.min(longestStreak, 7),
        target: 7,
      },
      {
        id: "studyDays10",
        name: "学习收藏家",
        current: Math.min(daily.size, 10),
        target: 10,
      },
    ],
    months,
    calendar,
  };
}
