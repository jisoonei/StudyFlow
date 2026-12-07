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
                  <stop offset="0%" stopColor="#ad8cde" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#ad8cde" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="#eee8f2"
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
                contentStyle={{
                  borderRadius: 14,
                  border: "1px solid #cdb8f5",
                  boxShadow: "var(--sf-hover-shadow)",
                }}
                cursor={{ stroke: "#cdb8f5", strokeDasharray: "3 3" }}
              />
              <Area
                type="monotone"
                dataKey="minutes"
                isAnimationActive={false}
                stroke="#9164cf"
                strokeWidth={3}
                fill="url(#trend-violet)"
                activeDot={{ r: 6, fill: "#9164cf", stroke: "white", strokeWidth: 2 }}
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
  const [focusedSubject, setFocusedSubject] = useState<string | null>(null);
  const active = data.subjects.find((g) => g.key === (highlight ?? focusedSubject));
  const hover = (key: string) => {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      setHighlight(key);
    }
  };
  return (
    <section className="sf-card">
      <div className="sf-heading">
        <h2>科目分布</h2>
        <span>本周</span>
      </div>
      {data.weekMinutes ? (
        <div className="sf-donut" data-linked={active ? true : undefined}>
          <div aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.subjects}
                  dataKey="minutes"
                  onMouseEnter={(_, index) => hover(data.subjects[index].key)}
                  onMouseLeave={() => setHighlight(null)}
                  innerRadius="70%"
                  outerRadius="96%"
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={false}
                >
                  {data.subjects.map((g) => (
                    <Cell
                      key={g.key}
                      fill={g.color}
                      className={active?.key === g.key ? "sf-highlight" : ""}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <span>
              <b>{active?.minutes ?? data.weekMinutes}</b>分钟
            </span>
          </div>
          <ul>
            {data.subjects.map((g) => (
              <li
                key={g.key}
                className={active?.key === g.key ? "sf-highlight" : undefined}
                onMouseEnter={() => hover(g.key)}
                onMouseLeave={() => setHighlight(null)}
                tabIndex={0}
                onFocus={() => setFocusedSubject(g.key)}
                onBlur={() => setFocusedSubject(null)}
              >
                <i style={{ backgroundColor: g.color }} />
                <span>{g.name}</span>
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
        <span>本周 · 按完成笔数</span>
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
              <strong>{p.count} 笔</strong>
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
            <Icon size={42} />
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
