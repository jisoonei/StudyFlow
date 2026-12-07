import { MobileMore, type Page } from "../components/Layout";
import {
  CalendarDays,
  Clock3,
  Flame,
  CheckCircle2,
  Circle,
  ChevronRight,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Trend,
  Subjects,
  Periods,
  Milestones,
} from "../components/DashboardCharts";
import { buildDashboardAnalytics } from "../lib/dashboardAnalytics";
import Footprints, { type CalendarState } from "../components/Footprints";
import {
  useGetCallerUserProfile,
  useGetSessions,
  useGetSubjects,
  useGetTasks,
} from "../hooks/useQueries";
import { getActiveTimer } from "../lib/timer";
import { previewBooks } from "../lib/homePreview";

interface Props {
  onNavigate: (page: Page) => void;
  onEdit: () => void;
  onRoom: () => void;
  onStartTask: (id: number) => void;
  onStartPlan: () => void;
  onStartFocus: () => void;
  calendar: CalendarState;
  onMonth: (date: CalendarState) => void;
  onDetail: (date: CalendarState) => void;
}

export default function DashboardPage({
  onEdit,
  onNavigate,
  onRoom,
  onStartTask,
  onStartPlan,
  onStartFocus,
  calendar,
  onMonth,
  onDetail,
}: Props) {
  const sessions = useGetSessions();
  const subjects = useGetSubjects();
  const plans = useGetTasks();
  const { data: profile } = useGetCallerUserProfile();
  const [expanded, setExpanded] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const refresh = () => setTick((t) => t + 1);
    const timerId = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timerId);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const data = useMemo(
    () =>
      buildDashboardAnalytics(
        sessions.data ?? [],
        plans.data ?? [],
        subjects.data ?? [],
        Date.now(),
      ),
    [sessions.data, plans.data, subjects.data, tick],
  );
  const timer = getActiveTimer();
  const queries = [sessions, subjects, plans];
  const tasks = new Map(plans.data?.map((t) => [t.id, t]));
  const list = [...data.plan.pendingIds, ...data.plan.doneIds].flatMap(
    (id) => tasks.get(id) ?? [],
  );
  const pending = data.plan.pendingIds;
  const progress =
    data.plan.progress === null ? null : Math.round(data.plan.progress * 100);
  const date = new Date().toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: "Asia/Shanghai",
  });
  return (
    <div className="sf-home" data-ocid="dashboard.page">
      <header>
        <div>
          <p>学习面板　·　{date}</p>
          <h1 title={profile?.name}>{profile?.name || "同学"}，你好！</h1>
        </div>
        <div className="sf-profile">
          {previewBooks !== null && (
            <label className="sf-fixture">
              样例
              <select
                aria-label="切换样例书架"
                value={previewBooks}
                disabled={!!timer}
                onChange={(e) =>
                  window.location.assign(`?books=${e.target.value}`)
                }
              >
                {[0, 1, 4, 7].map((n) => (
                  <option key={n} value={n}>
                    {n ? `${n} 本书` : "空桌"}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            className="sf-avatar md:hidden"
            aria-label="编辑资料"
            onClick={onEdit}
          >
            {profile?.avatar ?? "🦦"}
          </button>
          <MobileMore onNavigate={onNavigate} />
          <button
            type="button"
            className="sf-room-link hidden md:inline-flex"
            onClick={onRoom}
          >
            荣誉小窝 <ChevronRight size={16} />
          </button>
        </div>
      </header>
      {queries.some((q) => q.isError) ? (
        <div className="sf-card" role="alert">
          部分学习数据未能读取。
          <button
            type="button"
            onClick={() =>
              queries.forEach((q) => {
                if (q.isError) void q.refetch();
              })
            }
          >
            重新加载
          </button>
        </div>
      ) : queries.some((q) => !q.data) ? (
        <div role="status" className="sf-card">
          正在整理学习记录…
        </div>
      ) : (
        <>
          <section className="sf-metrics" aria-label="学习概览">
            {(
              [
                ["今日学习", data.todayMinutes, "分钟", Clock3, "today"],
                ["本周学习", data.weekMinutes, "分钟", CalendarDays, "week"],
                ["连续打卡", data.streak, "天", Flame, "streak"],
                ["今日完成", data.plan.done, "项", CheckCircle2, "done"],
              ] as const
            ).map(([name, n, unit, Icon, id]) => (
              <div key={name} data-ocid={`dashboard.${id}.card`}>
                <span>
                  <Icon size={17} />
                  {name}
                </span>
                <strong>{n}</strong> {unit}
              </div>
            ))}
          </section>
          <div className="sf-modules">
            <section
              className="sf-card sf-plans"
              data-ocid="dashboard.plan.card"
            >
              <div className="sf-heading">
                <h2>计划进度</h2>
                <button type="button" onClick={onStartPlan}>
                  {pending.length} 项待办
                  <ChevronRight size={16} />
                </button>
              </div>
              {progress !== null && (
                <div className="sf-plan-summary">
                  <span>
                    已完成 {data.plan.done} / {data.plan.total} 项 · 含此前待办
                  </span>
                  <strong>{progress}%</strong>
                  <div className="sf-track">
                    <i style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}
              {!list.length ? (
                <button type="button" onClick={onStartPlan}>
                  暂无待办，去添加计划
                </button>
              ) : (
                <ul className={expanded ? "expanded" : ""}>
                  {list.map((t, i) => (
                    <li key={t.id} title={t.description ?? undefined}>
                      {t.status === "done" ? (
                        <CheckCircle2 size={17} />
                      ) : (
                        <Circle size={17} />
                      )}
                      <span className="truncate">{t.title}</span>
                      <small>
                        {t.status === "done"
                          ? "今日完成"
                          : `${t.plannedMinutes} 分钟`}
                      </small>
                      {t.status === "todo" ? (
                        <button
                          type="button"
                          data-ocid={
                            i === 0 ? "dashboard.next_task_button" : undefined
                          }
                          disabled={!!timer}
                          onClick={() => onStartTask(t.id)}
                        >
                          开始
                        </button>
                      ) : (
                        <span>已完成</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {list.length > 3 && (
                <button
                  type="button"
                  className="md:hidden w-full"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? "收起" : `展开全部 ${list.length} 项`}
                </button>
              )}
            </section>
            <Trend data={data} />
            <Subjects data={data} />
            <Footprints
              dashboard={data}
              value={calendar}
              onChange={onMonth}
              onSelect={onDetail}
            />
            <Periods data={data} />
            <Milestones data={data} />
          </div>
        </>
      )}
      <section
        data-running={!!timer}
        className="sf-shortcuts"
        aria-label="学习快捷入口"
      >
        <button
          type="button"
          onClick={timer === "task" ? onStartPlan : onStartFocus}
          data-ocid="dashboard.focus_button"
        >
          <img src="/shortcuts/timer.webp" alt="" />
          {timer ? "继续计时" : "开始专注"}
        </button>
        <button
          type="button"
          onClick={onStartPlan}
          data-ocid="dashboard.primary_button"
        >
          <img src="/shortcuts/planner.webp" alt="" />
          学习计划
        </button>
      </section>
    </div>
  );
}
