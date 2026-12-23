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

export default function Analysis({calendar}: {calendar: CalendarState; onChange:(v:CalendarState)=>void}) {
  const {data,isError}=useGetSessions();
  const {data:collections}=useGetCollections();
  const {username}=useAuth();
  if(isError) return <p>读取失败，请稍后重试</p>;
  if(!data) return <p>正在整理记录…</p>;
  return <div className="sf-analysis sf-analysis-v2">
    <FocusRange key={username} owner={username} rows={validRecords(data,Date.now())} subjects={collections} initialDay={calendar.day}/>
  </div>;
}
