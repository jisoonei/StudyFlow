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

export default function FocusRange({ rows, subjects, owner }: {
  rows: Session[]; subjects?: Subject[]; owner: string | null;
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
  const [range,setRange] = useState<[string,string] | null>(null);
  const [from,to] = range ?? [start || first,today];
  const result = focusRange(rows,from,to);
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
  return <section className="sf-card sf-focus-range">
    <div className="sf-heading"><h2>专注统计</h2>
      <div className="sf-tabs">{["累计","自定义"].map((label,i) =>
        <button key={label} type="button" aria-pressed={Boolean(range) === Boolean(i)}
          onClick={() => setRange(i ? [start || first,today] : null)}>{label}</button>)}</div>
    </div>
    <div className="fr-dates">
      <label>起始日期<input type="date" value={from} max={to || today} min="1970-01-01"
        onChange={e=>range ? setRange([e.target.value,to]) : save(e.target.value)}/></label>
      {range ? <label>结束日期<input type="date" value={to} min={from} max={today}
        onChange={e=>setRange([from,e.target.value])}/></label> : <>
        <span>至今天</span><SyncStatus/>{start && <button type="button" onClick={()=>save("")}>恢复默认</button>}</>}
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
      {result.total > 0 && <details><summary>时间分布</summary>
        {result.groups.map(([id,m]) => <div className="fr-group" key={String(id)}>
          <span>{id === null ? "未归科" : subjects?.find(s=>s.id===id)?.name ?? "科目 #"+id}</span>
          <progress max={result.total} value={m}/><span>{duration(m)} · {(m*100/result.total).toFixed(1)}%</span>
        </div>)}</details>}
    </>}
    <details><summary>统计说明</summary>按北京时间统计已保存的记录。自然日均包含休息日，专注日均只算有记录的日期。累计起点随账号同步，区间选择仅影响本卡片。</details>
  </section>;
}
