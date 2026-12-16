import { ChevronLeft, ChevronRight } from "lucide-react";
import { isValidEvent } from "../lib/dashboardAnalytics";
import { useGetSessions } from "../hooks/useQueries";
import { dateKey, monthGrid } from "../lib/calendar";

export type CalendarState = { month: string; day?: string };
export default function Footprints({
  value,
  onChange,
  onSelect,
  dashboard,
}: {
  dashboard?: ReturnType<
    typeof import("../lib/dashboardAnalytics").buildDashboardAnalytics
  >;
  value: CalendarState;
  onChange: (value: CalendarState) => void;
  onSelect: (value: CalendarState) => void;
}) {
  const { data, isError, isLoading } = useGetSessions(!dashboard);
  const today = dateKey(Date.now());
  const month =
    dashboard && !dashboard.months.includes(value.month)
      ? dashboard.currentMonth
      : value.month;
  const day = value.day;
  const sample = dashboard?.calendar(month);
  const grid = monthGrid(month);
  const totals = new Map<string, number>();
  for (const entry of dashboard ? [] : (data ?? [])) {
    if (!isValidEvent(entry, Date.now())) continue;
    const key = dateKey(entry.timestamp);
    if (key.startsWith(month))
      totals.set(key, (totals.get(key) ?? 0) + entry.duration);
  }
  return (
    <section className="sf-card sf-calendar">
      <div className="sf-heading">
        <h2>学习足迹</h2>
        <div>
          <button
            type="button"
            aria-label="上个月"
            disabled={!!dashboard && !dashboard.months.includes(grid.previous)}
            onClick={() => onChange({ month: grid.previous })}
          >
            <ChevronLeft size={16} />
          </button>
          <strong>{month.replace("-", " 年 ")} 月</strong>
          <button
            type="button"
            aria-label="下个月"
            disabled={month >= today.slice(0, 7)}
            onClick={() => onChange({ month: grid.next })}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      {!dashboard && (isLoading || isError) ? (
        <p>{isError ? "足迹暂时无法读取" : "正在整理足迹…"}</p>
      ) : (
        <>
          <div className="sf-days">
            {Array.from("一二三四五六日", (label) => (
              <span key={label}>{label}</span>
            ))}
            {grid.days.map((key, i) => {
              const min = sample?.cells[i].minutes ?? totals.get(key) ?? 0;
              const hint = dashboard && key <= today
                ? `${Number(key.slice(5, 7))}月${Number(key.slice(-2))}日 · 专注 ${min} 分钟`
                : undefined;
              const column = (grid.offset + i) % 7 + 1;
              const placement = i === 0 ? { gridColumnStart: grid.offset + 1 } : undefined;
              const cell = (
                <button
                  type="button"
                  key={key}
                  disabled={key > today}
                  aria-label={`${key}，${min} 分钟`}
                  aria-pressed={day === key}
                  aria-current={today === key ? "date" : undefined}
                  data-level={
                    sample?.cells[i].level ??
                    (min >= 120
                      ? 4
                      : min >= 60
                        ? 3
                        : min >= 30
                          ? 2
                          : min > 0
                            ? 1
                            : 0)
                  }
                  style={hint ? undefined : placement}
                  onClick={() =>
                    (dashboard ? onChange : onSelect)({ month, day: key })
                  }
                >
                  {Number(key.slice(-2))}
                </button>
              );
              // Keep the tooltip on an unscaled grid item, not the animated button.
              return hint ? (
                <div
                  key={key}
                  className="sf-day-cell"
                  data-hint={hint}
                  data-column={column}
                  style={placement}
                >
                  {cell}
                </div>
              ) : cell;
            })}
          </div>
          <p>
            {sample
              ? `学习 ${sample.activeDays} 天 · ${sample.totalMinutes} 分钟`
              : `学习 ${totals.size} 天`}
            <span>
              少 <i />
              <i />
              <i />
              <i /> 多
            </span>
          </p>
          {sample && day?.startsWith(month) && (
            <button
              className="sf-day-detail"
              type="button"
              onClick={() => onSelect(value)}
            >
              {Number(day.slice(-2))} 日 ·{" "}
              {sample.cells[Number(day.slice(-2)) - 1]?.minutes ?? 0}{" "}
              分钟　查看分析 ›
            </button>
          )}
        </>
      )}
    </section>
  );
}
