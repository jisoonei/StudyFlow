import StudyDesk from "../components/StudyDesk";
import { MobileMore, type Page } from "../components/Layout";
import {
  CalendarDays,
  Clock3,
  Flame,
  CheckCircle2,
  Circle,
  ChevronRight,
  ArrowRight,
  Armchair,
  Timer,
  ListChecks,
  Pencil,
  BellRing,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Trend,
  Subjects,
  Periods,
  Milestones,
} from "../components/DashboardCharts";
import { buildDashboardAnalytics, local } from "../lib/dashboardAnalytics";
import Footprints, { type CalendarState } from "../components/Footprints";
import {
  useGetCallerUserProfile,
  useDashboardRecords,
  useGetCollections,
  useGetTasks,
} from "../hooks/useQueries";
import { getActiveTimer } from "../lib/timer";
import { previewBooks } from "../lib/homePreview";
import { loadReminders, nextReminder, REMINDER_CHANGE, remindersStorageKey, dateKeyLocal } from "../lib/reminders";
import "../pages/reminders.css";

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
  const records = useDashboardRecords(local(Date.now()).day);
  const subjects = useGetCollections();
  const plans = useGetTasks();
  const { data: profile } = useGetCallerUserProfile();
  const [expanded, setExpanded] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const refresh = () => setTick((t) => t + 1);
    const timerId = window.setInterval(refresh, 60000);
    const key = remindersStorageKey();
    const sync=(e:StorageEvent)=>{if(e.key===key)refresh();};
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(REMINDER_CHANGE,refresh);window.addEventListener("storage",sync);
    return () => {
      clearInterval(timerId);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(REMINDER_CHANGE,refresh);window.removeEventListener("storage",sync);
    };
  }, []);
  const data = useMemo(
    () =>
      buildDashboardAnalytics(
        records.sessions ?? [],
        plans.data ?? [],
        (subjects.data ?? []).map(c=>({...c,color:"#A78BDC"})),
        records.summary?.asOf ?? Date.now(),
        records.summary,
      ),
    [records.sessions, records.summary, plans.data, subjects.data, tick],
  );
  const timer = getActiveTimer();
  const next=nextReminder(loadReminders(),Date.now());
  const nextDate=next?new Date(next.at):null;
  const nextTime=nextDate?`${dateKeyLocal(nextDate)===dateKeyLocal(new Date())?"今天":nextDate.toLocaleDateString("zh-CN",{month:"numeric",day:"numeric"})} ${nextDate.toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit",hour12:false})}`:"";
  const queries = [records.query, subjects, plans];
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
    <div className="sf-home sf-page-container" data-ocid="dashboard.page">
      <header>
        <div className="sf-dashboard-identity">
          <button type="button" className="sf-dashboard-avatar md:hidden" aria-label="编辑资料" onClick={onEdit}>
            <span>{profile?.avatar ?? "🦦"}</span><i><Pencil size={12} /></i>
          </button>
          <div className="sf-dashboard-greeting">
            <p>{date}</p>
            <h1 title={profile?.name}>{profile?.name || "同学"}，你好！</h1>
            {profile?.signature?.trim() && <p className="sf-dashboard-signature" title={profile.signature}>{profile.signature}</p>}
          </div>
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
          <MobileMore onNavigate={onNavigate} />
          <button
            type="button"
            className="sf-room-link hidden md:inline-flex"
            onClick={onRoom}
          >
            <Armchair className="sf-room-icon" size={17} strokeWidth={1.75} />
            荣誉小窝 <ChevronRight className="sf-room-arrow" size={16} strokeWidth={1.75} />
          </button>
        </div>
      </header>
      <div className="sf-mobile-tools">
        <button type="button" className="sf-reminder-home-entry sf-pal-link" onClick={()=>onNavigate("study-tips")}>
          <img width="44" height="44" alt="" src={import.meta.env.BASE_URL+"desk/idle.webp"}/>
          <span className="sf-reminder-home-copy"><strong>学习搭子</strong><span>聊聊怎么学</span></span>
        </button>
        <button type="button" className="sf-reminder-home-entry" onClick={()=>onNavigate("reminders")}><span className="sf-reminder-home-icon"><BellRing size={20}/></span><span className="sf-reminder-home-copy"><strong>学习提醒</strong><span>{next?`${nextTime} · ${next.r.title}`:"安排下一次学习"}</span></span><span className="sf-reminder-home-end">{next?(next.r.pendingAt!=null?"待确认":"查看安排"):"去设置"}<ChevronRight size={17}/></span></button>
      </div>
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
                <h2>待办进度</h2>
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
                  暂无待办，去添加待办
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
                          : t.timerMode==="up"?"正向计时":`${t.plannedMinutes} 分钟`}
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
            <StudyDesk />
            <Trend data={data} />
            <Footprints
              dashboard={data}
              value={calendar}
              onChange={onMonth}
              onSelect={onDetail}
            />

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
          <img className="md:hidden" src="/shortcuts/timer.webp" alt="" />
          <span className="md:hidden">{timer ? "继续计时" : "开始专注"}</span>
          <span className="sf-action-copy hidden md:flex">
            <span className="sf-action-title">{timer ? "继续计时" : "开始专注"}</span>
            <span className="sf-action-subtitle">{timer ? "回到正在进行的学习" : "开启一段沉浸学习时光"}</span>
          </span>
          <span className="sf-action-cta hidden md:inline-flex" aria-hidden="true">
            <Timer size={17} strokeWidth={1.75} />
            {timer ? "继续计时" : "开始专注"} <ArrowRight size={16} strokeWidth={1.75} />
          </span>
        </button>
        <button
          type="button"
          onClick={onStartPlan}
          data-ocid="dashboard.primary_button"
        >
          <img className="md:hidden" src="/shortcuts/planner.webp" alt="" />
          <span className="md:hidden">我的待办</span>
          <span className="sf-action-icon hidden md:grid"><ListChecks size={23} strokeWidth={1.75} /></span>
          <span className="sf-action-copy hidden md:flex">
            <span className="sf-action-title">我的待办</span>
            <span className="sf-action-subtitle">安排下一项学习任务</span>
          </span>
          <ChevronRight className="sf-action-arrow hidden md:block" size={19} strokeWidth={1.75} />
        </button>
      </section>
    </div>
  );
}
