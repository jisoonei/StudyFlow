import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Award, Moon, Sun, Sunrise, Sunset, Trophy } from "lucide-react";
import { useState } from "react";
import type { buildDashboardAnalytics } from "../lib/dashboardAnalytics";

type Data = ReturnType<typeof buildDashboardAnalytics>;
export function Trend({ data }: { data: Data }) {
  const total = data.trend.reduce((sum, row) => sum + row.minutes, 0);
  return (
    <section className="sf-card sf-trend">
      <div className="sf-heading">
        <h2>学习趋势</h2>
        <span>近 7 天 · {total} 分钟</span>
      </div>
      {total === 0 ? (
        <p className="sf-empty">近 7 天还没有学习记录</p>
      ) : (
        <div className="sf-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              accessibilityLayer
              data={data.trend}
              margin={{ left: -22, top: 14, right: 18, bottom: 0 }}
            >
              <defs>
                <linearGradient id="trend-violet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ad8cde" stopOpacity={0.55} style={{ stopColor: "var(--sf-chart-area, #ad8cde)", stopOpacity: "var(--sf-chart-area-opacity, .55)" }} />
                  <stop offset="100%" stopColor="#ad8cde" stopOpacity={0.03} style={{ stopColor: "var(--sf-chart-area, #ad8cde)", stopOpacity: "var(--sf-chart-area-end-opacity, .03)" }} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--sf-chart-grid, #eee8f2)"
                strokeDasharray="4 4"
              />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                interval={0}
                tickFormatter={(d) =>
                  d === data.today ? "今天" : d.slice(5).replace("-", "/")
                }
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tickCount={5}
              />
              <Tooltip
                formatter={(v) => [`${v} 分钟`, "学习"]}
                contentStyle={{ borderRadius: 14, border: "1px solid var(--sf-chart-grid, #ece4f6)", color: "var(--sf-deep-plum)" }}
              />
              <Area
                type="monotone"
                dataKey="minutes"
                isAnimationActive={false}
                stroke="var(--sf-chart-stroke, #9164cf)"
                strokeWidth={3}
                fill="url(#trend-violet)"
                dot={{ r: 3.6, strokeWidth: 2, fill: "white" }}
              />
            </AreaChart>
          </ResponsiveContainer>
          <p className="sr-only">
            {data.trend
              .map((d) => `${d.date} 学习 ${d.minutes} 分钟`)
              .join("，")}
          </p>
        </div>
      )}
    </section>
  );
}
export function Subjects({ data }: { data: Data }) {
  const [highlight, setHighlight] = useState<string | null>(null);
  const color = (index: number, fallback: string) => `var(--sf-subject-${index % 5}, ${fallback})`;
  return (
    <section className="sf-card">
      <div className="sf-heading">
        <h2>科目分布</h2>
        <span>本周</span>
      </div>
      {data.weekMinutes ? (
        <div className="sf-donut" data-highlighted={highlight !== null} onMouseLeave={() => setHighlight(null)}>
          <div aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.subjects}
                  dataKey="minutes"
                  innerRadius="70%"
                  outerRadius="96%"
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={false}
                >
                  {data.subjects.map((g, i) => (
                    <Cell key={g.key} className="sf-subject-sector" fill={color(i, g.color)} data-subject-active={highlight === g.key} onMouseEnter={() => setHighlight(g.key)} onMouseLeave={() => setHighlight(null)} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <span>
              <b>{data.weekMinutes}</b>分钟
            </span>
          </div>
          <ul>
            {data.subjects.map((g, i) => (
              <li key={g.key} data-subject-active={highlight === g.key} onMouseEnter={() => setHighlight(g.key)} onMouseLeave={() => setHighlight(null)}>
                <i style={{ backgroundColor: color(i, g.color) }} />
                <span>
                  <span className="md:hidden">{g.name}</span>
                  <span className="hidden md:inline">{g.key === "task-unclassified" ? "未分类学习" : g.name}</span>
                </span>
                <strong>{g.minutes} 分钟</strong>
                <small>{Math.round(g.share * 100)}%</small>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="sf-empty">本周还没有可归类的学习记录</p>
      )}
    </section>
  );
}
export function Periods({ data }: { data: Data }) {
  const total = data.periods.reduce((sum, p) => sum + p.count, 0);
  return (
    <section className="sf-card sf-periods">
      <div className="sf-heading">
        <h2>专注时段</h2>
        <span><span className="md:hidden">本周 · 按完成笔数</span><span className="hidden md:inline">本周 · 按专注次数</span></span>
      </div>
      {total ? (
        data.periods.map((p, i) => {
          const Icon = [Sunrise, Sun, Sunset, Moon][i];
          return (
            <div key={p.name}>
              <Icon size={18} />
              <span>
                {p.name}{" "}
                <small>{["06–12", "12–18", "18–24", "00–06"][i]}</small>
              </span>
              <div className="sf-track">
                <i style={{ width: `${(p.count / total) * 100}%` }} />
              </div>
              <strong>{p.count} <span className="md:hidden">笔</span><span className="hidden md:inline">次</span></strong>
            </div>
          );
        })
      ) : (
        <p className="sf-empty">完成一次学习后，看看记录落在哪个时段。</p>
      )}
    </section>
  );
}
export function Milestones({ data }: { data: Data }) {
  return (
    <section className="sf-card sf-awards">
      <div className="sf-heading">
        <h2>成长里程碑</h2>
        <span>全部记录</span>
      </div>
      {data.milestones.map((m, i) => {
        const Icon = i ? Award : Trophy;
        return (
          <div key={m.id}>
            <Icon size={42} strokeWidth={1.75} />
            <div>
              <b>{m.name}</b>
              <p>
                {i ? "累计学习" : "最长连续学习"} {m.target} 天
              </p>
              <div className="sf-track">
                <i style={{ width: `${(m.current / m.target) * 100}%` }} />
              </div>
            </div>
            <strong>
              {m.current === m.target ? "已达成" : `${m.current} / ${m.target}`}
            </strong>
          </div>
        );
      })}
    </section>
  );
}
