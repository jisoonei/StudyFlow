import { itemNames, itemNote } from "../lib/focusItems";
import { validRecords } from "../lib/focusRange";
import { dateKey } from "../lib/calendar";
import type {Period} from "../components/FocusRange";
import Analysis from "../components/Analysis";
import type { CalendarState } from "../components/Footprints";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, FileText, ListChecks, Pencil, Trash2, CalendarDays, ChartNoAxesColumnIncreasing, ChevronDown, ChevronRight, Ellipsis } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import "./history.css";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../hooks/useAuth";
import type { Session } from "../api/types";
import {
  useDeleteSession,
  useGetSessions,

  useGetSubjects,
  useGetTasks,
  useUpdateSessionDuration,
} from "../hooks/useQueries";

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

type Range = "selected" | "all" | "today" | "week" | "month";

const RANGE_OPTIONS: Array<{ value: Range; label: string }> = [
  { value: "all", label: "全部" },
  { value: "today", label: "今天" },
  { value: "week", label: "近七天" },
  { value: "month", label: "本月" },
];

interface HistoryRecord {
  id: number;
  time: number; // 毫秒
  title: string;
  description?: string | null;
  minutes: number;
  fromTask: boolean;
  group: string;
}

export default function HistoryPage({analysis, onTab, calendar, onChange}: {
  analysis: boolean;
  onTab: (analysis: boolean) => void;
  calendar: CalendarState;
  onChange: (date: CalendarState) => void;
}) {
  const { username } = useAuth();
  const preferenceKey = `studyflow:summary-preferences:${username ?? "anonymous"}`;
  // 历史只读单一事件表
  const { data: sessions, isLoading } = useGetSessions();

  const { data: subjects } = useGetSubjects();
  const { data: tasks } = useGetTasks();
  const deleteSession = useDeleteSession();
  const updateDuration = useUpdateSessionDuration();

  const [period,setPeriod]=useState<Period>();
  const [range, setRange] = useState<Range>("all");
  const [dayOverrides, setDayOverrides] = useState<Record<string, boolean>>({});
  const [dayLimit, setDayLimit] = useState(7);
  const changeRange = (value: Range) => {
    setRange(value);
    setDayOverrides({});
    setDayLimit(7);
  };
  const [pendingDelete, setPendingDelete] = useState<HistoryRecord | null>(null);
  const [editing, setEditing] = useState<HistoryRecord | null>(null);
  const [minutesInput, setMinutesInput] = useState("");

  const records = useMemo<HistoryRecord[]>(() => {
    const resolve = itemNames(subjects,tasks);

    const list = validRecords(sessions ?? [], Date.now()).map((s: Session) => {
      const title=resolve(s);
      return {
        id: s.id,
        time: s.timestamp,
        title,
        description: itemNote(s,title),
        minutes: s.duration,
        fromTask: s.taskId != null,
        group: s.title && s.title!==title ? s.title : "",
      };
    });
    return list.sort((a, b) => b.time - a.time);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, subjects, tasks]);

  const filtered = useMemo(() => {
    if(range==="selected" && period) return records.filter(r=>{
      const key=dateKey(r.time);
      return key>=period.from && key<=period.to;
    });
    if (range === "all") return records;
    const now = Date.now();
    const from = range === "month" ? dateKey(now).slice(0, 7) + "-01" : dateKey(now - (range === "today" ? 0 : 6 * 86400000));
    return records.filter((r) => dateKey(r.time) >= from && r.time <= now);
  }, [records, range, period]);

  const rangeMinutes = filtered.reduce((sum, r) => sum + r.minutes, 0);
  const datedRecords = useMemo(() => {
    const days = new Map<string, { rec: HistoryRecord; index: number }[]>();
    filtered.forEach((rec, index) => {
      const key = dateKey(rec.time);
      const rows = days.get(key) ?? [];
      rows.push({ rec, index });
      days.set(key, rows);
    });
    return [...days.entries()];
  }, [filtered]);
  const averageMinutes = filtered.length ? Math.round(rangeMinutes / filtered.length) : 0;
  const taskRecords = filtered.filter((r) => r.fromTask).length;

  const openEdit = (rec: HistoryRecord) => {
    setEditing(rec);
    setMinutesInput(String(rec.minutes));
  };

  const saveDuration = async () => {
    if (!editing) return;
    const minutes = Number(minutesInput);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      toast.error("请输入大于 0 的分钟数");
      return;
    }
    try {
      await updateDuration.mutateAsync({
        sessionId: editing.id,
        minutes: Math.round(minutes),
      });
      toast.success("时长已修正");
      setEditing(null);
    } catch {
      toast.error("修正失败，请重试");
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteSession.mutateAsync(pendingDelete.id);
      toast.success("记录已删除");
    } catch {
      toast.error("删除失败");
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <div className="sf-page-container sf-history-page max-md:p-4 w-full max-md:max-w-5xl max-md:mx-auto" data-ocid="history.page">
      <div className="mb-5 flex items-center justify-between flex-wrap gap-2">
        <h1 className="page-title">历史记录</h1>
        <div className="sf-tabs sf-history-tabs" aria-label="历史与分析">
          <button type="button" aria-pressed={analysis} onClick={() => onTab(true)}>专注统计</button>
          <button type="button" aria-pressed={!analysis} onClick={() => {if(analysis)changeRange(period?"selected":"all");onTab(false)}}>专注明细</button>
        </div>
      </div>

      {analysis ? <Analysis period={period} onPeriod={setPeriod} calendar={calendar} onChange={onChange}/> : <>
      <div className="sf-history-range">
        {period&&<button type="button" className="text-sm text-primary" aria-pressed={range==="selected"} onClick={()=>changeRange("selected")}>
          {period.from}{period.from!==period.to?" 至 "+period.to:""}
        </button>}
        <div className="sf-tabs" aria-label="记录范围">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => changeRange(opt.value)}
              aria-pressed={range === opt.value}
              data-ocid={`history.range.${opt.value}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      {!isLoading && (
        <div className="sf-history-overview" aria-label="专注概览">
          {[
            { label: "专注时长", value: rangeMinutes, unit: "分钟", Icon: Clock },
            { label: "专注记录", value: filtered.length, unit: "次", Icon: FileText },
            { label: "平均每次", value: averageMinutes, unit: "分钟", Icon: ChartNoAxesColumnIncreasing },
            { label: "待办专注", value: taskRecords, unit: "次", Icon: ListChecks },
          ].map(({ label, value, unit, Icon }) => (
            <div className="sf-history-stat" key={label}>
              <span><Icon size={17} /> {label}</span>
              <strong>{value.toLocaleString("zh-CN")}<small>{unit}</small></strong>
            </div>
          ))}
        </div>
      )}


      {isLoading ? (
        <div className="space-y-3" data-ocid="history.loading_state">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
          data-ocid="history.empty_state"
        >
          <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-40" />
          <p className="text-muted-foreground font-semibold">
            {records.length === 0 ? "暂无专注记录" : "这个时间段还没有记录"}
          </p>
        </motion.div>
      ) : (
        <div className="sf-history-records" data-ocid="history.list">
          <div className="sf-history-section-heading"><h2>专注明细</h2><span>{filtered.length} 条</span></div>
          {datedRecords.slice(0, dayLimit).map(([date, rows], dayIndex) => {
            const opened = dayOverrides[date] ?? dayIndex < 3;
            return (
            <section className="sf-history-day" key={date}>
              <h3>
                <button type="button" className="sf-history-date" aria-expanded={opened} aria-controls={`history-day-${date}`}
                  onClick={() => setDayOverrides((old) => ({...old, [date]: !opened}))}>
                  <span className="sf-history-date-name"><CalendarDays size={16} /> {formatDate(rows[0].rec.time)}</span>
                  <span className="sf-history-date-summary">{rows.length} 次 · {rows.reduce((sum, {rec}) => sum + rec.minutes, 0)} 分钟 {opened ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</span>
                </button>
              </h3>
              {opened && <ul className="sf-history-day-list" id={`history-day-${date}`}>
                <AnimatePresence initial={false}>
                  {rows.map(({ rec, index: idx }) => (
                    <motion.li key={rec.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="sf-history-record"
                      data-source={rec.fromTask ? "task" : "focus"}
                      data-ocid={`history.item.${idx + 1}`}>
                      <div className="sf-history-record-body">
                        <strong>{rec.title}</strong>{rec.group&&<span className="text-xs text-muted-foreground"> · {rec.group}</span>}
                        {rec.description && <p>{rec.description}</p>}
                        <span className="sf-history-source">{rec.fromTask ? "待办专注" : "专注"}</span>
                      </div>
                      <div className="sf-history-record-meta">
                        <div className="sf-history-record-duration"><Clock size={15} aria-hidden="true" /><b>{rec.minutes}</b><span>分钟</span></div>
                        <time>{new Date(rec.time).toLocaleTimeString("zh-CN", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false })}</time>
                      </div>
                      <div className="sf-history-record-actions">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`管理记录 ${rec.title}`} className="rounded-xl text-muted-foreground"><Ellipsis size={20} /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl">
                            <DropdownMenuItem onSelect={() => openEdit(rec)} data-ocid={`history.edit_button.${idx + 1}`}><Pencil size={16} /> 修正时长</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setPendingDelete(rec)} disabled={deleteSession.isPending} className="text-destructive" data-ocid={`history.delete_button.${idx + 1}`}><Trash2 size={16} /> 删除记录</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>}
            </section>
          );})}
          {datedRecords.length > dayLimit && <Button variant="outline" className="sf-history-secondary sf-history-expand" onClick={() => setDayLimit((n) => n + 7)}>查看更多日期（剩余 {datedRecords.length - dayLimit} 天）</Button>}
        </div>
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="rounded-3xl max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-extrabold">修正专注时长</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5 mt-2">
            <p className="text-sm text-muted-foreground">
              {editing?.title} · 原记录 {editing?.minutes} 分钟
            </p>
            <Input
              type="number"
              min={1}
              value={minutesInput}
              onChange={(e) => setMinutesInput(e.target.value)}
              className="rounded-xl"
              autoFocus
              data-ocid="history.edit_minutes_input"
            />
          </div>
          <DialogFooter className="mt-4">
            <Button
              variant="ghost"
              className="rounded-xl"
              onClick={() => setEditing(null)}
            >
              取消
            </Button>
            <Button
              className="rounded-xl bg-primary text-primary-foreground font-bold"
              onClick={saveDuration}
              disabled={updateDuration.isPending}
              data-ocid="history.edit_save_button"
            >
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>删除这条记录？</AlertDialogTitle>
            <AlertDialogDescription>
              删除后无法恢复，{pendingDelete?.minutes ?? 0}
              分钟专注时长也会相应剔除；关联的学习任务本身不受影响。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="rounded-xl bg-destructive text-destructive-foreground hover:opacity-90"
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </>}
    </div>
  );
}
