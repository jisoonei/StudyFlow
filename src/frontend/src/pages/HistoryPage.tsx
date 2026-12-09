import { dateKey } from "../lib/calendar";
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

type Range = "all" | "today" | "week" | "month";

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
  const preferenceKey = import.meta.env.VITE_USE_MOCK === "true"
    ? "studyflow:mock:summary-preferences"
    : `studyflow:summary-preferences:${username}`;
  // 历史只读单一事件表
  const { data: sessions, isLoading } = useGetSessions();
  const { data: subjects } = useGetSubjects();
  const deleteSession = useDeleteSession();
  const updateDuration = useUpdateSessionDuration();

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

  const subjectName = (id?: number | null): string => {
    if (id == null) return "专注";
    return subjects?.find((s) => s.id === id)?.name ?? "未知";
  };

  const records = useMemo<HistoryRecord[]>(() => {
    const list = (sessions ?? []).map((s: Session) => ({
      id: s.id,
      time: s.timestamp,
      title: s.title || subjectName(s.subjectId),
      description: s.notes,
      minutes: s.duration,
      fromTask: s.taskId != null,
      group: s.taskId != null ? `计划 · ${s.title || "未命名任务"}`
        : s.subjectId != null ? subjectName(s.subjectId)
        : /^(自由专注|背诵|刷题|真题模拟)(?:：|$)/.exec(s.notes ?? "")?.[1] || "其他专注",
    }));
    return list.sort((a, b) => b.time - a.time);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, subjects]);

  const filtered = useMemo(() => {
    if (range === "all") return records;
    const now = Date.now();
    const from = range === "month" ? dateKey(now).slice(0, 7) + "-01" : dateKey(now - (range === "today" ? 0 : 6 * 86400000));
    return records.filter((r) => dateKey(r.time) >= from && r.time <= now);
  }, [records, range]);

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
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <h1 className="sr-only">学习记录与分析</h1>
        <div className="sf-tabs sf-history-tabs" aria-label="历史与分析">
          <button type="button" aria-pressed={!analysis} onClick={() => onTab(false)}>历史记录</button>
          <button type="button" aria-pressed={analysis} onClick={() => onTab(true)}>学习分析</button>
        </div>
      </motion.div>

      {analysis ? <Analysis calendar={calendar} onChange={onChange}/> : <>
      <div className="sf-history-range">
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
        <div className="sf-history-overview" aria-label="学习概览">
          {[
            { label: "学习时长", value: rangeMinutes, unit: "分钟", Icon: Clock },
            { label: "学习记录", value: filtered.length, unit: "次", Icon: FileText },
            { label: "平均每次", value: averageMinutes, unit: "分钟", Icon: ChartNoAxesColumnIncreasing },
            { label: "计划计时", value: taskRecords, unit: "次", Icon: ListChecks },
          ].map(({ label, value, unit, Icon }) => (
            <div className="sf-history-stat" key={label}>
              <span><Icon size={17} /> {label}</span>
              <strong>{value.toLocaleString("zh-CN")}<small>{unit}</small></strong>
            </div>
          ))}
        </div>
      )}

      {filtered.length > 0 && <CategorySummary key={preferenceKey} storageKey={preferenceKey} records={records} filtered={filtered} />}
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
            {records.length === 0 ? "暂无学习记录" : "这个时间段还没有记录"}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            完成一个学习任务或一次专注后，就会在这里看到它
          </p>
        </motion.div>
      ) : (
        <div className="sf-history-records" data-ocid="history.list">
          <div className="sf-history-section-heading"><h2>学习明细</h2><span>{filtered.length} 条</span></div>
          {datedRecords.slice(0, dayLimit).map(([date, rows], dayIndex) => {
            const opened = dayOverrides[date] ?? dayIndex === 0;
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
                      <div className="sf-history-record-icon">{rec.fromTask ? <ListChecks size={19} /> : <Clock size={19} />}</div>
                      <div className="sf-history-record-body">
                        <strong>{rec.title}</strong>
                        <div className="sf-history-record-meta">
                          <span>{new Date(rec.time).toLocaleTimeString("zh-CN", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false })}</span>
                          <span className="sf-history-source">{rec.fromTask ? "计划计时" : "专注"}</span>
                        </div>
                        {rec.description && <p>{rec.description}</p>}
                      </div>
                      <div className="sf-history-record-duration"><b>{rec.minutes}</b><span>分钟</span></div>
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
            <DialogTitle className="font-extrabold">修正学习时长</DialogTitle>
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
              分钟学习时长也会相应剔除；关联的学习任务本身不受影响。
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


function CategorySummary({ storageKey, records, filtered }: {
  storageKey: string;
  records: HistoryRecord[];
  filtered: HistoryRecord[];
}) {
  const [choices, setChoices] = useState<Map<string, boolean>>(() => {
    try {
      return new Map(JSON.parse(localStorage.getItem(storageKey) || "[]"));
    } catch {
      return new Map();
    }
  });
  const [manage, setManage] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const counts = new Map<string, number>();
  for (const record of records) counts.set(record.group, (counts.get(record.group) ?? 0) + 1);
  const totals = new Map<string, { minutes: number; count: number }>();
  for (const record of filtered) {
    const total = totals.get(record.group) ?? { minutes: 0, count: 0 };
    total.minutes += record.minutes;
    total.count++;
    totals.set(record.group, total);
  }

  const included = (name: string) => choices.get(name) ?? (counts.get(name) ?? 0) >= 2;
  const visible = [...totals].filter(([name]) => included(name)).sort((a,b) => b[1].minutes - a[1].minutes);

  function toggle(name: string) {
    const next = new Map(choices);
    next.set(name, !included(name));
    setChoices(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch {
      toast.error("当前浏览器无法保存分类偏好，本次选择仍然有效");
    }
  }

  const maxMinutes = Math.max(1, ...visible.map(([, total]) => total.minutes));
  return (
    <section className="sf-history-category">
      <div className="sf-history-section-heading">
        <div><h2>分类累计时长</h2><p>按累计时长排序</p></div>
        <Button size="sm" variant="outline" className="sf-history-secondary" onClick={() => setManage(true)}>管理分类</Button>
      </div>
      <ul className="sf-history-category-list">
        {(expanded ? visible : visible.slice(0, 5)).map(([name, total]) => (
          <li key={name} className="sf-history-category-row">
            <div><span title={name}>{name}</span><small>{total.count} 次</small></div>
            <div className="sf-history-bar" aria-hidden="true"><i style={{ width: `${total.minutes / maxMinutes * 100}%` }} /></div>
            <strong>{total.minutes}<small> 分钟</small></strong>
          </li>
        ))}
      </ul>
      {visible.length === 0 && <p className="sf-history-note">默认显示累计至少两次的分类，可在管理分类中调整。</p>}
      {visible.length > 5 && <Button variant="ghost" size="sm" className="sf-history-expand" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "收起" : `查看全部 ${visible.length} 类`}
      </Button>}
      <Dialog open={manage} onOpenChange={setManage}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>管理累计分类</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">勾选想在汇总里查看的分类。学习明细和总时长都会保留。</p>
          <div className="max-h-[50dvh] overflow-y-auto divide-y divide-border">
            {[...counts.keys()].sort((a,b) => a.localeCompare(b, "zh-CN")).map(name => (
              <label key={name} className="flex items-center gap-3 py-2">
                <input type="checkbox" checked={included(name)} onChange={() => toggle(name)} />
                <span className="break-all">{name}</span>
              </label>
            ))}
          </div>
          <Button onClick={() => setManage(false)}>完成</Button>
        </DialogContent>
      </Dialog>
    </section>
  );
}
