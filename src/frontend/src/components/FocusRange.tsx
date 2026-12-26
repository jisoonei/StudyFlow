import { addHours, totals, shortTime } from "../lib/focusItems";
import { useGetTasks } from "../hooks/useQueries";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SyncStatus } from "../components/OrganizerSync";
import { useEffect, useState } from "react";
import type { Session, Subject } from "../api/types";
import { dateKey } from "../lib/calendar";
import { focusRange } from "../lib/focusRange";
import "./focusRange.css";

function duration(value: number | null) {
  if (value === null) return "—";
  const m = Math.round(value);
  if (!m && value) return "不足1分钟";
  return m < 60 ? m+"分钟" : Math.floor(m/60)+"小时"+(m%60 ? m%60+"分钟" : "");
}

export type Period = { mode:string; anchor:string; chosen?:string[]; from:string; to:string };
export type PeriodProps = { period?:Period; onPeriod?:(p:Period)=>void };
export default function FocusRange({ rows, subjects, owner, initialDay,period,onPeriod }: PeriodProps & {
  rows: Session[]; subjects?: Subject[]; initialDay?:string; owner: string | null;
}) {
  const now = Date.now(), today = dateKey(now);
  const first = dateKey(rows.reduce((t,r) => Math.min(t,r.timestamp),now));
  const key = "studyflow:focus-start:"+owner;
  const readStart = () => {
    try {
      const s = owner && localStorage.getItem(key);
      return s && /^\d{4}-\d\d-\d\d$/.test(s) && s <= today && dateKey(Date.parse(s)) === s ? s : "";
    } catch { return ""; }
  };
  const [start,setStart] = useState(readStart);
  useEffect(()=>{
    const refresh=()=>setStart(readStart());
    window.addEventListener("studyflow:organizer-change",refresh);
    window.addEventListener("storage",refresh);
    return ()=>{window.removeEventListener("studyflow:organizer-change",refresh);window.removeEventListener("storage",refresh);};
  },[key]);
  const [warning,warn] = useState(false);
  const [mode, setMode] = useState(period?.mode??(initialDay?"日":"月"));
  const [anchor,move]=useState(period?.anchor??(initialDay||today));
  const [chosen,setCustom]=useState<string[]|undefined>(period?.chosen);
  const custom=chosen??[start||first,today];
  const range=mode==="自定义";
  const iso=(ms:number)=>new Date(ms).toISOString().slice(0,10);
  const day=86400000;
  const a=new Date(anchor+"T00:00:00Z");
  const month=(delta:number)=>Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+delta,1);
  const monday=+a-(a.getUTCDay()+6)%7*day;
  const [from,end]=range?custom:mode==="累计"?[start||first,today]:mode==="月"?[iso(month(0)),iso(month(1)-day)]:
    mode==="周"?[iso(monday),iso(monday+6*day)]:[anchor,anchor];
  const to=end>today?today:end;
  useEffect(()=>{onPeriod?.({mode,anchor,chosen,from,to})},[mode,anchor,chosen,from,to,onPeriod]);
  const [filter,select]=useState<string>();
  const {data:tasks}=useGetTasks();
  const result=focusRange(rows,from,to,subjects,tasks);
  const selected=rows.filter(r=>dateKey(r.timestamp)>=from && dateKey(r.timestamp)<=to);
  const daily=new Map<string,number>();

  const slices=result?.groups??[];
  const picked=slices.find(g=>g.id===filter);
  const summary=totals(rows,Date.parse(today)/day);
  const hours=Array<number>(24).fill(0);
  const trendFrom=mode==="日"?iso(Date.parse(from)-day*6):from;
  const trendRows=mode==="日"?rows.filter(r=>dateKey(r.timestamp)>=trendFrom&&dateKey(r.timestamp)<=to):selected;
  for(const row of selected)addHours(hours,row.timestamp,row.duration);
  const periodData=hours.map((v,i)=>({name:i+"时",time:i+":00",minutes:+v.toFixed(1)}));
  const byMonth=Number(result?.days)>62;
  for(const row of trendRows) {
    const key=dateKey(row.timestamp).slice(0,byMonth?7:10);
    daily.set(key,(daily.get(key)??0)+row.duration);

  }
  const trend:{date:string;label:string;minutes:number}[]=[];
  if(result) for(let d=Date.parse(trendFrom);d<=Date.parse(to);) {
    const date=iso(d).slice(0,byMonth?7:10);
    trend.push({date,label:byMonth?date:date.slice(5),minutes:daily.get(date)??0});
    const t=new Date(d);
    d=byMonth?Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,1):d+day;
  }
  const peak=Math.max(0,...daily.values());
  useEffect(()=>select(undefined),[from,to]);
  const tooltipStyle = { borderRadius: 12, border: "1px solid #cdb8f5", boxShadow: "0 4px 16px #49345f12" };
  function save(value:string) {
    if (value > today) return;
    setStart(value);
    if (!owner) return;
    try {
      if (value) localStorage.setItem(key,value);
      else localStorage.removeItem(key);
      window.dispatchEvent(new Event("studyflow:organizer-change"));
      warn(false);
    } catch { warn(true); }
  }
  return <><div className="sf-focus-range fr-toolbar">
    <div className="sf-tabs flex-wrap">{["累计","日","周","月","自定义"].map(label=>
      <button key={label} type="button" aria-pressed={mode===label}
        onClick={()=>{setMode(label);move(today)}}>{label}</button>)}</div>
    <div className="fr-dates">
      {range||mode==="累计"?<>
        <label>起始日期<input type="date" value={from} max={to || today} min="1970-01-01"
          onChange={e=>{if(e.target.validity.valid && e.target.value)range ? setCustom([e.target.value,to]) : save(e.target.value)}}/></label>
        {range ? <label>结束日期<input type="date" value={end} min={from} max={today}
          onChange={e=>{if(e.target.validity.valid && e.target.value)setCustom([from,e.target.value])}}/></label> : <>
          <span>至今天</span><SyncStatus/>{start && <button type="button" onClick={()=>save("")}>恢复默认</button>}</>}
      </>:<>
        <button aria-label="上一周期" disabled={from<="1970-01-01"} onClick={()=>move(iso(Date.parse(from)-day))}>‹</button>
        <input aria-label="选择日期" type="date" value={anchor} min="1970-01-01" max={today}
          onChange={e=>{if(e.target.value && e.target.validity.valid)move(e.target.value)}}/>
        <button aria-label="下一周期" disabled={to>=today} onClick={()=>move(iso(Date.parse(to)+day))}>›</button>
        {mode==="周"&&<span>{from} 至 {to}</span>}
      </>}
    </div>
    {warning && <p role="status">统计起点仅本次有效。</p>}
    </div><section className="sf-card sf-focus-range">
    {!result || to > today || from < "1970-01-01" ? <p role="alert">请选择有效日期区间。</p> : <>
      <div className="fr-metrics">
        <div>专注时长<strong>{shortTime(result.total)}</strong></div>
        <div>专注次数<strong>{result.count}次</strong></div>
        <div>专注天数<strong>{result.active}天</strong></div>
        <div title={"专注日均 "+duration(result.activeAverage)}>日均时长<strong>{shortTime(result.average)}</strong></div>
      </div>
      <div className="sf-heading"><h2>专注时长分布</h2></div>
      {!slices.length?<p className="py-5">暂无记录</p>:<>
        <div className="fr-items">
          <svg viewBox="0 0 250 250" className="fr-pie" role="img" aria-label="专注时长分布">
            {slices.map(g=>{
              const angle=(value:number)=>2*Math.PI*value/result.total-.62*Math.PI;
              const a=angle(g.start),b=angle(g.end),mid=(a+b)/2;
              const r=filter===g.id?123:119;
              const pos=(v:number)=>[125+r*Math.cos(v),125+r*Math.sin(v)].join(" ");
              const d="M125 125 L"+pos(a)+" A"+r+" "+r+" 0 "+(b-a>Math.PI?1:0)+" 1 "+pos(b)+"Z";
              const offset=slices.length===1?0:b-a>1.9?64:82;
              return <g key={g.id} onClick={()=>select(filter===g.id?undefined:g.id)}>
                <title>{g.name} · {duration(g.minutes)}</title>
                {slices.length===1?<circle cx="125" cy="125" r={r} fill={g.color}/>:<path d={d} stroke="white" strokeWidth={Math.min(2,(b-a)*30)} fill={g.color}/>}
                {b-a>.54&&<text x={125+offset*Math.cos(mid)} y={130+offset*Math.sin(mid)} fill={g.ink} textAnchor="middle" fontWeight="600" fontSize={b-a<.7?12:14}>{(100*g.minutes/result.total).toFixed(1)}%</text>}
              </g>
            })}
          </svg>
          <div className="fr-legend">
            <div className="fr-columns"><span>事项</span><span>次数</span><span>时长</span><span>占比</span></div>
            {slices.map(g=><button type="button" className="fr-columns" aria-pressed={filter===g.id} key={g.id} onClick={()=>select(filter===g.id?undefined:g.id)}>
              <span><i style={{background:g.color}}/>{g.name}</span><span>{g.count}</span>
              <span>{shortTime(g.minutes)}</span><span>{(100*g.minutes/result.total).toFixed(1)}%</span>
            </button>)}
          </div>
        </div>
        {picked&&<div className="fr-logs">{picked.records.map(x=>
          <div key={x.id}><span>{x.title && x.title!==picked.name ? x.title+" · " : ""}{new Date(x.timestamp).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"})}</span><b>{duration(x.duration)}</b></div>)}</div>}
      </>}
    </>}
  </section>
  {result && result.total>0 && <div className="fr-charts">
        <section className="sf-card sf-analysis-trend">
          <div className="sf-heading"><h2>专注趋势</h2><span>{mode==="日"?"近7天 · ":""}最高 {peak} 分钟</span></div>
          {(
            <div className="sf-analysis-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart accessibilityLayer data={trend} margin={{ top: 12, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="#eee8f2" strokeDasharray="4 4" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} minTickGap={22} interval="preserveStartEnd" />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} width={38} allowDecimals={false} tickCount={5} />
                  <Tooltip labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ""} formatter={(v) => [`${v} 分钟`, "专注时长"]} contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="minutes" stroke="#8b63cc" strokeWidth={2.5} fill="#f4eafd" isAnimationActive={false}
                    dot={trend.length === 1} activeDot={{ r: 5, fill: "#8b63cc", stroke: "#fff", strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
              <p className="sr-only">{trend.map((d) => `${d.date} ${d.minutes} 分钟`).join("，")}</p>
            </div>
          )}
        </section>
            <section className="sf-card sf-analysis-period-card">
              <div className="sf-heading"><h2>专注时段</h2><span>分钟</span></div>
              <div className="sf-analysis-chart sf-analysis-period-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart accessibilityLayer data={periodData} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid vertical={false} stroke="#eee8f2" strokeDasharray="4 4" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} width={32} allowDecimals={false} tickCount={5} />
                    <Tooltip labelFormatter={(_, payload) => payload?.[0]?.payload?.time ?? ""} formatter={(v) => [`${v} 分钟`, "专注时长"]} contentStyle={tooltipStyle} cursor={{ fill: "#f4eafd" }} />
                    <Bar dataKey="minutes" fill="#a78bdc" radius={[6, 6, 0, 0]} maxBarSize={48} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
                <p className="sr-only">{periodData.map((p) => `${p.name} ${p.time} ${p.minutes} 分钟`).join("，")}</p>
              </div>
            </section>
  </div>}
  <section className="sf-card fr-summary">
    <div>今日专注<strong>{shortTime(summary.minutes)}</strong>{summary.count} 次 · 最长 {shortTime(summary.longest)}</div>
    <div>累计专注<strong>{shortTime(summary.total)}</strong>{rows.length} 次 · 日均 {shortTime(summary.avg)}</div>
  </section>
  </>;
}
