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
import { cn } from "@/lib/utils";
import { Clock, FileText, ListChecks, Pencil, Trash2 } from "lucide-react";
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

type Range = "all" | "today" | "week";

const RANGE_OPTIONS: Array<{ value: Range; label: string }> = [
  { value: "all", label: "全部" },
  { value: "today", label: "今天" },
  { value: "week", label: "近七天" },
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
    const from = dateKey(now - (range === "today" ? 0 : 6 * 86400000));
    return records.filter((r) => dateKey(r.time) >= from && r.time <= now);
  }, [records, range]);

  const rangeMinutes = filtered.reduce((sum, r) => sum + r.minutes, 0);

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
    <div className="sf-page-container max-md:p-4 w-full max-md:max-w-5xl max-md:mx-auto" data-ocid="history.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <h1 className="page-title">历史</h1>
        <div className="sf-tabs mt-3">
          <button type="button" aria-pressed={!analysis} onClick={() => onTab(false)}>历史记录</button>
          <button type="button" aria-pressed={analysis} onClick={() => onTab(true)}>学习分析</button>
        </div>
      </motion.div>

      {analysis ? <Analysis calendar={calendar} onChange={onChange}/> : <>
      <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
        <div className="inline-flex bg-secondary rounded-xl p-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRange(opt.value)}
              className={cn(
                "px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors",
                range === opt.value
                  ? "bg-card text-foreground shadow-cat"
                  : "text-muted-foreground hover:text-foreground",
              )}
              data-ocid={`history.range.${opt.value}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span className="text-sm font-semibold text-muted-foreground">
          共 {filtered.length} 条 · {rangeMinutes} 分钟
        </span>
      </div>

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
        <ul className="space-y-3" data-ocid="history.list">
          <AnimatePresence>
            {filtered.map((rec, idx) => (
              <motion.li
                key={rec.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ type: "spring", stiffness: 300, damping: 22 }}
                className="bg-white rounded-2xl shadow-cat border border-border p-4 flex items-start gap-4"
                data-ocid={`history.item.${idx + 1}`}
              >
                <div className="mt-0.5 shrink-0 text-muted-foreground">
                  {rec.fromTask ? (
                    <ListChecks className="w-4 h-4" />
                  ) : (
                    <Clock className="w-4 h-4" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-foreground">
                      {rec.title}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {rec.minutes} 分钟
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatDate(rec.time)}
                  </p>
                  {rec.description && (
                    <p className="text-sm text-muted-foreground mt-1.5 italic">
                      “{rec.description}”
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEdit(rec)}
                    className="rounded-xl text-muted-foreground hover:text-foreground"
                    data-ocid={`history.edit_button.${idx + 1}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setPendingDelete(rec)}
                    disabled={deleteSession.isPending}
                    className="rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    data-ocid={`history.delete_button.${idx + 1}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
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

  return (
    <details className="mb-4 rounded-2xl border border-border bg-white px-4 py-3">
      <summary className="cursor-pointer font-bold">分类累计时长</summary>
      <div className="my-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">默认展示累计记录过两次的分类。</p>
        <Button size="sm" variant="outline" onClick={() => setManage(true)}>管理分类</Button>
      </div>
      <ul className="divide-y divide-border">
        {(expanded ? visible : visible.slice(0, 5)).map(([name, total]) => (
          <li key={name} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 break-words">{name}</span>
            <span className="shrink-0 tabular-nums">{total.count} 次 · {total.minutes} 分钟</span>
          </li>
        ))}
      </ul>
      {visible.length === 0 && <p className="py-2 text-sm text-muted-foreground">当前时段暂无展示的分类，可在管理分类中选择。</p>}
      {visible.length > 5 && <Button variant="ghost" size="sm" onClick={() => setExpanded(!expanded)}>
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
    </details>
  );
}
