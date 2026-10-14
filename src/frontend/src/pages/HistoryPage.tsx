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
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, FileText, ListChecks, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { Task } from "../api/types";
import {
  useDeleteSession,
  useDeleteTask,
  useGetSessions,
  useGetSubjects,
  useGetTasks,
} from "../hooks/useQueries";

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString("zh-CN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

interface HistoryRecord {
  key: string;
  kind: "task" | "session";
  id: number;
  time: number; // 毫秒
  title: string;
  description?: string | null;
  minutes: number;
}

export default function HistoryPage() {
  const { data: doneTasks, isLoading: tasksLoading } = useGetTasks("done");
  const { data: sessions, isLoading: sessionsLoading } = useGetSessions();
  const { data: subjects } = useGetSubjects();
  const deleteTask = useDeleteTask();
  const deleteSession = useDeleteSession();
  const [pendingDelete, setPendingDelete] = useState<HistoryRecord | null>(null);

  const subjectName = (id?: number | null): string => {
    if (id == null) return "专注";
    return subjects?.find((s) => s.id === id)?.name ?? "未知";
  };

  const records = useMemo<HistoryRecord[]>(() => {
    const taskRecs: HistoryRecord[] = (doneTasks ?? []).map((t: Task) => ({
      key: `task-${t.id}`,
      kind: "task",
      id: t.id,
      time: t.completedAt ?? t.createdAt,
      title: t.title,
      description: t.description,
      minutes: t.actualMinutes ?? 0,
    }));
    const sessRecs: HistoryRecord[] = (sessions ?? []).map((s) => ({
      key: `session-${s.id}`,
      kind: "session",
      id: s.id,
      time: s.timestamp,
      title: subjectName(s.subjectId),
      description: s.notes,
      minutes: s.duration,
    }));
    return [...taskRecs, ...sessRecs].sort((a, b) => b.time - a.time);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneTasks, sessions, subjects]);

  const loading = tasksLoading || sessionsLoading;

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    try {
      if (target.kind === "task") {
        await deleteTask.mutateAsync(target.id);
      } else {
        await deleteSession.mutateAsync(target.id);
      }
      toast.success("记录已删除");
    } catch {
      toast.error("删除失败");
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <div className="p-6 w-full" data-ocid="history.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-extrabold text-foreground">历史记录</h1>
        <p className="text-muted-foreground mt-1">
          已完成的学习任务与专注记录
        </p>
      </motion.div>

      {loading ? (
        <div className="space-y-3" data-ocid="history.loading_state">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : records.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
          data-ocid="history.empty_state"
        >
          <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-40" />
          <p className="text-muted-foreground font-semibold">暂无学习记录</p>
          <p className="text-sm text-muted-foreground mt-1">
            完成一个学习任务或一次专注后，就会在这里看到它
          </p>
        </motion.div>
      ) : (
        <ul className="space-y-3" data-ocid="history.list">
          <AnimatePresence>
            {records.map((rec, idx) => (
              <motion.li
                key={rec.key}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ type: "spring", stiffness: 300, damping: 22 }}
                className="bg-card rounded-2xl shadow-cat border border-border p-4 flex items-start gap-4"
                data-ocid={`history.item.${idx + 1}`}
              >
                <div className="mt-0.5 shrink-0 text-muted-foreground">
                  {rec.kind === "task" ? (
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
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setPendingDelete(rec)}
                  disabled={deleteTask.isPending || deleteSession.isPending}
                  className="shrink-0 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  data-ocid={`history.delete_button.${idx + 1}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>删除这条记录？</AlertDialogTitle>
            <AlertDialogDescription>
              删除后无法恢复，{pendingDelete?.minutes ?? 0}
              分钟学习时长也会相应剔除。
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
    </div>
  );
}
