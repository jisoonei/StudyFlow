import { validRecords } from "../lib/focusRange";
import FocusRange, {type PeriodProps} from "./FocusRange";
import { useAuth } from "../hooks/useAuth";
import { useGetSessions, useGetSubjects } from "../hooks/useQueries";
import type { CalendarState } from "./Footprints";

export default function Analysis({calendar,period,onPeriod}: PeriodProps & {calendar: CalendarState; onChange:(v:CalendarState)=>void}) {
  const {data,isError}=useGetSessions();
  const {data:subjects}=useGetSubjects();
  const {username}=useAuth();
  if(isError) return <p>读取失败，请稍后重试</p>;
  if(!data) return <p>正在整理记录…</p>;
  return <div className="sf-analysis sf-analysis-v2">
    <FocusRange period={period} onPeriod={onPeriod} key={username} owner={username} rows={validRecords(data,Date.now())} subjects={subjects} initialDay={calendar.day}/>
  </div>;
}
