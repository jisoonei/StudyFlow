import { validRecords } from "../lib/focusRange";
import FocusRange from "./FocusRange";
import { useAuth } from "../hooks/useAuth";
import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  useGetCollections,
  useGetSessions,
  useGetSubjects,
  useGetTasks,
} from "../hooks/useQueries";
import { dateKey, monthGrid } from "../lib/calendar";
import Footprints, { type CalendarState } from "./Footprints";

const dimensions = ["科目", "集合"] as const;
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
  const [showAll, setShowAll] = useState(false);
  const { month, day } = calendar;
  const dates = monthGrid(month).days;
  const daily = new Map<string, number>();
  const groups = new Map<string, number>();
  const periods = [0, 0, 0, 0];
  const { username } = useAuth();
  const records = validRecords(data ?? [], Date.now());
  const entries = records.filter(s => dateKey(s.timestamp).startsWith(month));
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
        : collections?.find((c) => c.id === task?.collectionId)?.name;
    const name = label || (dimension === "集合" && e.taskId == null ? "非计划专注" : "未分类");
    groups.set(name, (groups.get(name) ?? 0) + e.duration);
    periods[Math.floor(((new Date(e.timestamp).getUTCHours() + 8) % 24) / 6)]++;
  }
  const today = dateKey(Date.now());
  const trend = dates.filter((d) => d <= today).map((d) => ({ date: d, label: `${Number(d.slice(-2))}日`, minutes: daily.get(d) ?? 0 }));
  const periodData = ["夜间", "上午", "下午", "晚间"].map((name, i) => ({
    name, time: ["0–6时", "6–12时", "12–18时", "18–24时"][i], count: periods[i],
  }));
  const ranked = [...groups].sort((a, b) => b[1] - a[1]);
  const peak = Math.max(0, ...daily.values());
  const tooltipStyle = { borderRadius: 12, border: "1px solid #cdb8f5", boxShadow: "0 4px 16px #49345f12" };
  return (
    <div className="sf-analysis sf-analysis-v2">
      {data && !isError && <FocusRange key={username} owner={username} rows={records} subjects={subjects}/>}
      <div className="sf-analysis-overview">
        <Footprints value={calendar} onChange={onChange} onSelect={onChange} />
        <section className="sf-card sf-analysis-trend">
          <div className="sf-heading"><h2>本月每日时长</h2><span>最高 {peak} 分钟</span></div>
          {isError ? <p>学习数据暂时无法读取。</p> : !data ? <p>正在整理记录…</p> : (
            <div className="sf-analysis-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart accessibilityLayer data={trend} margin={{ top: 12, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="#eee8f2" strokeDasharray="4 4" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} minTickGap={22} interval="preserveStartEnd" />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} width={38} allowDecimals={false} tickCount={5} />
                  <Tooltip labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ""} formatter={(v) => [`${v} 分钟`, "学习时长"]} contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="minutes" stroke="#8b63cc" strokeWidth={2.5} fill="#f4eafd" isAnimationActive={false}
                    dot={trend.length === 1} activeDot={{ r: 5, fill: "#8b63cc", stroke: "#fff", strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
              <p className="sr-only">{trend.map((d) => `${d.date} ${d.minutes} 分钟`).join("，")}</p>
            </div>
          )}
        </section>
      </div>
      {data && !isError && (
        <>
          <section className="sf-card sf-analysis-summary">
            <div className="sf-heading">
              <h2>{day ?? month} 学习概览</h2>
              {day && <button type="button" onClick={() => { setShowAll(false); onChange({ month }); }}>查看整月</button>}
            </div>
            <div className="sf-analysis-metrics">
              <div><span>学习时长</span><strong>{total.toLocaleString("zh-CN")} <small>分钟</small></strong></div>
              <div><span>学习记录</span><strong>{selected.length} <small>次</small></strong></div>
              <div><span>平均每次</span><strong>{selected.length ? Math.round(total / selected.length) : 0} <small>分钟</small></strong></div>
            </div>
          </section>
          <div className="sf-analysis-breakdown">
            <section className="sf-card sf-analysis-group-card">
              <div className="sf-heading"><h2>学习分布</h2><span>{day ? "当日" : "整月"}</span></div>
              <div className="sf-tabs" aria-label="分布维度">
                {dimensions.map((d) => (
                  <button type="button" key={d} aria-pressed={dimension === d} onClick={() => { setDimension(d); setShowAll(false); }}>{d}</button>
                ))}
              </div>
              {!ranked.length ? <p className="sf-history-note">这段时间还没有学习记录。</p> : (
                <>
                  <ul className="sf-analysis-rank">
                    {(showAll ? ranked : ranked.slice(0, 5)).map(([name, n]) => (
                      <li key={name}>
                        <div><span title={name}>{name}</span><strong>{n} 分钟 <small>· {total ? Math.round(n / total * 100) : 0}%</small></strong></div>
                        <div className="sf-history-bar" aria-hidden="true"><i style={{ width: `${total ? n / total * 100 : 0}%` }} /></div>
                      </li>
                    ))}
                  </ul>
                  {ranked.length > 5 && <button className="sf-analysis-more" type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? "收起" : `查看全部 ${ranked.length} 类`}</button>}
                </>
              )}
              {dimension === "集合" && <p className="sf-history-note">按任务当前所属集合统计；非计划专注单列，缺少集合信息归为未分类。</p>}
            </section>
            <section className="sf-card sf-analysis-period-card">
              <div className="sf-heading"><h2>完成时段分布</h2><span>{selected.length} 次记录</span></div>
              <div className="sf-analysis-chart sf-analysis-period-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart accessibilityLayer data={periodData} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid vertical={false} stroke="#eee8f2" strokeDasharray="4 4" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} width={32} allowDecimals={false} tickCount={5} />
                    <Tooltip labelFormatter={(_, payload) => payload?.[0]?.payload?.time ?? ""} formatter={(v) => [`${v} 次`, "完成记录"]} contentStyle={tooltipStyle} cursor={{ fill: "#f4eafd" }} />
                    <Bar dataKey="count" fill="#a78bdc" radius={[6, 6, 0, 0]} maxBarSize={48} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
                <p className="sr-only">{periodData.map((p) => `${p.name} ${p.time} ${p.count} 次`).join("，")}</p>
              </div>
              <p className="sf-history-note">按记录完成时间统计次数，而非学习时长。</p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
