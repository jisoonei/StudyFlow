import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SyncStatus } from "../components/OrganizerSync";
import { useEffect, useState } from "react";
import type { Session, TaskCollection } from "../api/types";
import { dateKey } from "../lib/calendar";
import { focusRange } from "../lib/focusRange";
import "./focusRange.css";

function duration(value: number | null) {
  if (value === null) return "—";
  const m = Math.round(value);
  if (!m && value) return "不足1分钟";
  return m < 60 ? m+"分钟" : Math.floor(m/60)+"小时"+(m%60 ? m%60+"分钟" : "");
}

export default function FocusRange({ rows, subjects, owner, initialDay }: {
  rows: Session[]; subjects?: TaskCollection[]; initialDay?:string; owner: string | null;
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
  const [mode, setMode] = useState(initialDay?"日":"累计");
  const [anchor,move]=useState(initialDay||today);
  const [custom,setCustom]=useState([start||first,today]);
  const range=mode==="自定义";
  const iso=(ms:number)=>new Date(ms).toISOString().slice(0,10);
  const day=86400000;
  const a=new Date(anchor+"T00:00:00Z");
  const month=(delta:number)=>Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+delta,1);
  const monday=+a-(a.getUTCDay()+6)%7*day;
  const [from,end]=range?custom:mode==="累计"?[start||first,today]:mode==="月"?[iso(month(0)),iso(month(1)-day)]:
    mode==="周"?[iso(monday),iso(monday+6*day)]:[anchor,anchor];
  const to=end>today?today:end;
  const [filter,select]=useState<number|null|undefined>();
  const result=focusRange(rows,from,to);
  const selected=rows.filter(r=>dateKey(r.timestamp)>=from && dateKey(r.timestamp)<=to);
  const daily=new Map<string,number>();
  const periodData=["夜间","上午","下午","晚间"].map((name,i)=>({name,count:0,time:i*6+"–"+(i+1)*6+" 时"}));
  const byMonth=Number(result?.days)>62;
  for(const row of selected) {
    const key=dateKey(row.timestamp).slice(0,byMonth?7:10);
    daily.set(key,(daily.get(key)??0)+row.duration);
    periodData[Math.floor(new Date(row.timestamp+28800000).getUTCHours()/6)].count++;
  }
  const trend:{date:string;label:string;minutes:number}[]=[];
  if(result) for(let d=Date.parse(from);d<=Date.parse(to);) {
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
  return <><section className="sf-card sf-focus-range">
    <div className="sf-tabs flex-wrap">{["累计","日","周","月","自定义"].map(label=>
      <button key={label} type="button" aria-pressed={mode===label}
        onClick={()=>{setMode(label);move(today)}}>{label}</button>)}</div>
    <div className="fr-dates">
      {range||mode==="累计"?<>
        <label>起始日期<input type="date" value={from} max={to || today} min="1970-01-01"
          onChange={e=>range ? setCustom([e.target.value,to]) : save(e.target.value)}/></label>
        {range ? <label>结束日期<input type="date" value={end} min={from} max={today}
          onChange={e=>setCustom([from,e.target.value])}/></label> : <>
          <span>至今天</span><SyncStatus/>{start && <button type="button" onClick={()=>save("")}>恢复默认</button>}</>}
      </>:<>
        <button aria-label="上一周期" disabled={from<="1970-01-01"} onClick={()=>move(iso(Date.parse(from)-day))}>‹</button>
        <input aria-label="选择日期" type="date" value={anchor} min="1970-01-01" max={today}
          onChange={e=>{if(e.target.value && e.target.validity.valid)move(e.target.value)}}/>
        <button aria-label="下一周期" disabled={to>=today} onClick={()=>move(iso(Date.parse(to)+day))}>›</button>
        {from!==to&&<span>{from} 至 {to}</span>}
      </>}
    </div>
    {warning && <p role="status">统计起点仅本次有效。</p>}
    {!result || to > today || from < "1970-01-01" ? <p role="alert">请选择有效日期区间。</p> : <>
      <div className="fr-metrics">
        <div>专注时长<strong>{duration(result.total)}</strong></div>
        <div>专注次数<strong>{result.count} 次</strong></div>
        <div>专注天数<strong>{result.active} / {result.days} 天</strong></div>
        <div>自然日均<strong>{duration(result.average)}</strong></div>
        <div>专注日均<strong>{duration(result.activeAverage)}</strong></div>
      </div>
      {result.total===0?<p className="py-5">所选区间暂无专注记录</p>:<>
        <div className="sf-heading mt-5"><h2>集合分布</h2></div>
        <div className="flex rounded-full overflow-hidden h-3 my-4">{result.groups.map(([id,m],i)=>
          <span key={String(id)} style={{width:100*m/result.total+"%",background:["#8B63CC","#CDB8F5","#F58FA6","#FFE08A","#A78BDC"][i%5]}}/>)}</div>
        {result.groups.map(([id,m],i)=><button className="fr-group w-full text-left" key={String(id)}
          aria-pressed={id===filter} onClick={()=>select(id===filter?undefined:id)}>
          <span className="break-all"><span style={{color:["#8B63CC","#CDB8F5","#F58FA6","#FFE08A","#A78BDC"][i%5]}}>● </span>{id===null?"未分类":subjects?.find(c=>c.id===id)?.name??selected.find(x=>x.collectionId===id)?.collectionNameSnapshot??"已删除集合"}</span>
          <span/><span>{duration(m)} · {(m*100/result.total).toFixed(1)}%</span>
        </button>)}
        {filter!==undefined&&selected.filter(x=>(x.collectionId??null)===filter).map(x=>
          <p key={x.id} className="py-1 break-all">{dateKey(x.timestamp)} · {x.title||x.notes||"自由专注"} · {duration(x.duration)}</p>)}
      </>}
    </>}
    <details><summary>统计说明</summary>按北京时间统计已保存的记录。自然日均包含休息日，专注日均只算有记录的日期。累计起点随账号同步，区间选择仅影响本卡片。</details>
  </section>
  {result && result.total>0 && <>
        <section className="sf-card sf-analysis-trend">
          <div className="sf-heading"><h2>专注趋势</h2><span>最高 {peak} 分钟</span></div>
          {(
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
  </>}
  </>;
}
