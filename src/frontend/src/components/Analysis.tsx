import { isValidEvent } from "../lib/dashboardAnalytics";
import { useState } from "react";
import {
  useGetCollections,
  useGetSessions,
  useGetSubjects,
  useGetTasks,
} from "../hooks/useQueries";
import { dateKey, monthGrid } from "../lib/calendar";
import Footprints, { type CalendarState } from "./Footprints";

const dimensions = ["科目", "集合", "模式"] as const;
export default function Analysis({
  calendar,
  onChange,
}: {
  calendar: CalendarState;
  onChange: (date: CalendarState) => void;
}) {
  const { data, isError } = useGetSessions();
  const { data: subjects } = useGetSubjects();
  const { data: tasks } = useGetTasks();
  const { data: collections } = useGetCollections();
  const [dimension, setDimension] =
    useState<(typeof dimensions)[number]>("科目");
  const { month, day } = calendar;
  const dates = monthGrid(month).days;
  const daily = new Map<string, number>();
  const groups = new Map<string, number>();
  const periods = [0, 0, 0, 0];
  const entries = (data ?? []).filter(
    (s) =>
      isValidEvent(s, Date.now()) && dateKey(s.timestamp).startsWith(month),
  );
  for (const e of entries) {
    const key = dateKey(e.timestamp);
    daily.set(key, (daily.get(key) ?? 0) + e.duration);
  }
  const selected = day
    ? entries.filter((e) => dateKey(e.timestamp) === day)
    : entries;
  const total = selected.reduce((n, e) => n + e.duration, 0);
  for (const e of selected) {
    const task = tasks?.find((t) => t.id === e.taskId);
    const label =
      dimension === "科目"
        ? subjects?.find((s) => s.id === e.subjectId)?.name
        : dimension === "集合"
          ? collections?.find((c) => c.id === task?.collectionId)?.name
          : e.taskId != null
            ? "计划计时"
            : /^(自由专注|背诵|刷题|真题模拟)(?:：|$)/.exec(e.notes ?? "")?.[1];
    const name = label || "未分类";
    groups.set(name, (groups.get(name) ?? 0) + e.duration);
    periods[Math.floor(((new Date(e.timestamp).getUTCHours() + 8) % 24) / 6)]++;
  }
  const peak = Math.max(1, ...daily.values());
  return (
    <div className="sf-analysis">
      <Footprints value={calendar} onChange={onChange} onSelect={onChange} />
      {data && !isError && (
        <>
          <section className="sf-card">
            <div className="sf-heading">
              <h2>
                {day ?? month} · {total} 分钟
              </h2>
              {day && (
                <button type="button" onClick={() => onChange({ month })}>
                  查看整月
                </button>
              )}
            </div>
            {!selected.length ? (
              <p>这段时间还没有学习记录。</p>
            ) : (
              <>
                <div className="sf-tabs">
                  {dimensions.map((d) => (
                    <button
                      type="button"
                      key={d}
                      aria-pressed={dimension === d}
                      onClick={() => setDimension(d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <ul>
                  {[...groups]
                    .sort((a, b) => b[1] - a[1])
                    .map(([key, n]) => (
                      <li key={key}>
                        <div className="flex justify-between gap-3">
                          <span className="break-all">{key}</span>
                          <span className="shrink-0">
                            {n} 分钟 ·{" "}
                            {total ? Math.round((n / total) * 100) : 0}%
                          </span>
                        </div>
                        <progress aria-label={key} value={n} max={total || 1} />
                      </li>
                    ))}
                </ul>
                {dimension === "集合" && (
                  <p>按任务当前所属集合统计，缺少信息的记录归为未分类。</p>
                )}
                <h3>完成时段 · {selected.length} 笔</h3>
                <div className="grid grid-cols-4 text-center">
                  {periods.map((n, i) => (
                    <span key={["夜间", "上午", "下午", "晚间"][i]}>
                      {["0–6", "6–12", "12–18", "18–24"][i]} 时<br />
                      {n} 笔
                    </span>
                  ))}
                </div>
              </>
            )}
          </section>
          <section className="sf-card">
            <h2>本月每日时长</h2>
            <svg
              viewBox="0 0 310 83"
              role="img"
              aria-label={`本月每日学习时长，最高 ${Math.max(0, ...daily.values())} 分钟`}
            >
              <title>每日学习时长（分钟）</title>
              <path d="M5 76H305" stroke="#ddd4ed" />
              <polyline
                fill="none"
                stroke="#8b63cc"
                strokeWidth="2.5"
                strokeLinejoin="round"
                points={dates
                  .filter((d) => d <= dateKey(Date.now()))
                  .map(
                    (d, i) =>
                      `${5 + (i * 300) / (dates.length - 1)},${76 - (68 * (daily.get(d) ?? 0)) / peak}`,
                  )
                  .join(" ")}
              />
            </svg>
            <div className="flex justify-between">
              <span>1 日</span>
              <span>最高 {Math.max(0, ...daily.values())} 分钟</span>
              <span>{dates.length} 日</span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
