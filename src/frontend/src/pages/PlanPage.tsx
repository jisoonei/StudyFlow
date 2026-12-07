import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { claimTimer, elapsedOf, formatClock, releaseTimer } from "../lib/timer";
import {
  FolderPlus,
  Pause,
  Play,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { Task, TaskCollection } from "../api/types";
import {
  useCompleteTask,
  useCreateCollection,
  useCreateTask,
  useDeleteCollection,
  useDeleteTask,
  useGetCollections,
  useGetTasks,
  useUpdateTask,
} from "../hooks/useQueries";

// ---- 任务计时器（模块级：切页不丢失进行中的计时） ----
interface RunningTimer {
  taskId: number;
  accumulatedSec: number;
  resumedAt: number | null; // null = 暂停中
}
let timerStore: RunningTimer | null = null;

export function startTaskTimer(taskId: number) {
  if (timerStore) {
    toast.error("已有进行中的任务，请先结束它");
    return false;
  }
  if (!claimTimer("task")) {
    toast.error("「开始专注」正在计时，请先结束它");
    return false;
  }
  timerStore = { taskId, accumulatedSec: 0, resumedAt: Date.now() };
  return true;
}

const UNGROUPED = "__none";

export default function PlanPage() {
  const { data: tasks, isLoading } = useGetTasks("todo");
  const { data: collections = [] } = useGetCollections();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const completeTask = useCompleteTask();
  const createCollection = useCreateCollection();
  const deleteCollection = useDeleteCollection();

  const [timer, setTimer] = useState<RunningTimer | null>(timerStore);
  const [, forceTick] = useState(0);

  // 新建任务表单
  const [taskOpen, setTaskOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [minutesStr, setMinutesStr] = useState("45");
  const [collectionId, setCollectionId] = useState<string>(UNGROUPED);

  // 新建集合表单
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [collectionName, setCollectionName] = useState("");

  // 每秒刷新计时显示
  useEffect(() => {
    if (!timer || timer.resumedAt === null) return;
    const iv = setInterval(() => forceTick((n) => n + 1), 1000);
    return () => clearInterval(iv);
  }, [timer]);

  const startTimer = (taskId: number) => {
    if (startTaskTimer(taskId)) setTimer(timerStore);
  };

  const pauseTimer = () => {
    if (!timerStore || timerStore.resumedAt === null) return;
    timerStore = {
      taskId: timerStore.taskId,
      accumulatedSec: elapsedOf(timerStore.accumulatedSec, timerStore.resumedAt),
      resumedAt: null,
    };
    setTimer(timerStore);
  };

  const resumeTimer = () => {
    if (!timerStore || timerStore.resumedAt !== null) return;
    timerStore = { ...timerStore, resumedAt: Date.now() };
    setTimer(timerStore);
  };

  const finishTimer = async () => {
    if (!timerStore) return;
    const t = timerStore;
    const seconds = Math.max(1, elapsedOf(t.accumulatedSec, t.resumedAt));
    timerStore = null;
    releaseTimer("task");
    setTimer(null);
    try {
      const done = await completeTask.mutateAsync({
        taskId: t.taskId,
        actualSeconds: seconds,
      });
      toast.success(`已记录 ${done.actualMinutes} 分钟，任务完成！`);
    } catch {
      toast.error("记录失败，已保留本次时长，可点「结束」重试");
      // 恢复计时器，避免白学
      timerStore = {
        taskId: t.taskId,
        accumulatedSec: seconds,
        resumedAt: Date.now(),
      };
      claimTimer("task");
      setTimer(timerStore);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const minutes = Number(minutesStr);
    if (!title.trim() || !minutes || minutes <= 0) {
      toast.error("请填写任务名和时长");
      return;
    }
    try {
      await createTask.mutateAsync({
        title: title.trim(),
        description: description.trim() || null,
        plannedMinutes: Math.round(minutes),
        collectionId: collectionId === UNGROUPED ? null : Number(collectionId),
      });
      toast.success(`已添加「${title.trim()}」`);
      setTitle("");
      setDescription("");
      setMinutesStr("45");
      setCollectionId(UNGROUPED);
      setTaskOpen(false);
    } catch {
      toast.error("添加任务失败");
    }
  };

  const handleAddCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectionName.trim()) return;
    try {
      await createCollection.mutateAsync(collectionName.trim());
      toast.success(`已创建集合「${collectionName.trim()}」`);
      setCollectionName("");
      setCollectionOpen(false);
    } catch {
      toast.error("创建集合失败");
    }
  };

  const handleDeleteCollection = async (c: TaskCollection) => {
    try {
      await deleteCollection.mutateAsync(c.id);
      toast.success(`集合已删除，其中的任务已移至未分组`);
    } catch {
      toast.error("删除集合失败");
    }
  };

  const handleDeleteTask = async (task: Task) => {
    if (timerStore?.taskId === task.id) {
      toast.error("该任务正在计时，请先结束");
      return;
    }
    try {
      await deleteTask.mutateAsync(task.id);
      toast.success("任务已删除");
    } catch {
      toast.error("删除任务失败");
    }
  };

  const handleMoveTask = async (task: Task, value: string) => {
    const nextCollectionId = value === UNGROUPED ? null : Number(value);
    try {
      await updateTask.mutateAsync({
        taskId: task.id,
        patch: { collectionId: nextCollectionId },
      });
    } catch {
      toast.error("移动失败");
    }
  };

  const groups = useMemo(() => {
    const todo = tasks ?? [];
    const list = collections.map((c) => ({
      collection: c as TaskCollection | null,
      items: todo.filter((t) => t.collectionId === c.id),
    }));
    const ungrouped = todo.filter((t) => t.collectionId == null);
    if (ungrouped.length > 0) {
      list.push({ collection: null, items: ungrouped });
    }
    return list;
  }, [tasks, collections]);

  return (
    <div className="sf-page-container max-md:p-6 w-full" data-ocid="plan.page">
      <div className="flex flex-wrap items-center justify-between mb-8 gap-3">
        <div>
          <h1 className="page-title">学习计划</h1>
          <p className="text-muted-foreground mt-1">
            今天想完成哪些任务？添加后点开始计时
          </p>
        </div>
        <Dialog open={collectionOpen} onOpenChange={setCollectionOpen}>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              className="rounded-2xl font-bold shrink-0"
              data-ocid="plan.open_collection_modal_button"
            >
              <FolderPlus className="w-4 h-4 mr-1" /> 新建集合
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-extrabold">新建待办集合</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddCollection} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label>集合名称</Label>
                <Input
                  placeholder="例如：期末冲刺"
                  value={collectionName}
                  onChange={(e) => setCollectionName(e.target.value)}
                  className="rounded-xl"
                  autoFocus
                />
              </div>
              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-xl"
                  onClick={() => setCollectionOpen(false)}
                >
                  取消
                </Button>
                <Button
                  type="submit"
                  disabled={!collectionName.trim()}
                  className="flex-1 rounded-xl bg-primary text-primary-foreground font-bold"
                >
                  创建
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        <Dialog open={taskOpen} onOpenChange={setTaskOpen}>
          <DialogTrigger asChild>
            <Button
              className="rounded-2xl bg-primary text-primary-foreground font-bold shadow-cat-pink hover:opacity-90 shrink-0"
              data-ocid="plan.open_task_modal_button"
            >
              <Plus className="w-4 h-4 mr-1" /> 新建任务
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-extrabold">新建任务</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddTask} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label>任务名</Label>
                <Input
                  placeholder="例如：操作系统"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="rounded-xl"
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label>详细描述（可选）</Label>
                <Textarea
                  placeholder="例如：完成第三章学习"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="rounded-xl resize-none"
                  rows={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label>计划时长（分钟）</Label>
                <Input
                  type="number"
                  min="1"
                  placeholder="例如：45"
                  value={minutesStr}
                  onChange={(e) => setMinutesStr(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>所属集合（可选）</Label>
                <Select value={collectionId} onValueChange={setCollectionId}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value={UNGROUPED}>未分组</SelectItem>
                    {collections.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-xl"
                  onClick={() => setTaskOpen(false)}
                >
                  取消
                </Button>
                <Button
                  type="submit"
                  disabled={
                    !title.trim() ||
                    !minutesStr ||
                    Number(minutesStr) <= 0 ||
                    createTask.isPending
                  }
                  className="flex-1 rounded-xl bg-primary text-primary-foreground font-bold"
                >
                  添加
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-3" data-ocid="plan.loading_state">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : (tasks ?? []).length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
          data-ocid="plan.empty_state"
        >
          <p className="text-muted-foreground font-semibold">
            还没有待办任务
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            新建一个任务，点开始就能计时学习
          </p>
        </motion.div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section
              key={group.collection ? `c${group.collection.id}` : "ungrouped"}
            >
              <div className="flex items-center justify-between mb-2 px-1">
                <h2 className="section-title">
                  {group.collection ? group.collection.name : "未分组"} ·{" "}
                  {group.items.length}
                </h2>
                {group.collection && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCollection(group.collection!)}
                    className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    aria-label="删除集合"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <ul className="space-y-3">
                <AnimatePresence>
                  {group.items.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      collections={collections}
                      timer={
                        timer && timer.taskId === task.id ? timer : null
                      }
                      onStart={() => startTimer(task.id)}
                      onPause={pauseTimer}
                      onResume={resumeTimer}
                      onFinish={finishTimer}
                      onDelete={() => handleDeleteTask(task)}
                      onMove={(v) => handleMoveTask(task, v)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function TaskCard({
  task,
  collections,
  timer,
  onStart,
  onPause,
  onResume,
  onFinish,
  onDelete,
  onMove,
}: {
  task: Task;
  collections: TaskCollection[];
  timer: RunningTimer | null;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onDelete: () => void;
  onMove: (value: string) => void;
}) {
  const elapsedSec = timer ? elapsedOf(timer.accumulatedSec, timer.resumedAt) : 0;
  const over = timer ? elapsedSec >= task.plannedMinutes * 60 : false;

  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className="bg-card rounded-2xl shadow-cat border border-border p-4"
    >
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-bold text-foreground">{task.title}</p>
          {task.description && (
            <p className="text-sm text-muted-foreground mt-0.5">
              {task.description}
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-1">
            计划 {task.plannedMinutes} 分钟
            {over && " · 已超过计划时长"}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Select
            value={String(task.collectionId ?? UNGROUPED)}
            onValueChange={onMove}
          >
            <SelectTrigger
              className="h-8 w-[110px] text-xs rounded-lg"
              aria-label="移动到集合"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value={UNGROUPED}>未分组</SelectItem>
              {collections.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <button
            type="button"
            onClick={onDelete}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            aria-label="删除任务"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        {timer ? (
          <>
            <span
              className={cn(
                "text-2xl font-extrabold tabular-nums",
                over ? "text-primary" : "text-foreground",
              )}
            >
              {formatClock(elapsedSec)}
            </span>
            <div className="flex-1" />
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl"
              onClick={timer.resumedAt === null ? onResume : onPause}
            >
              {timer.resumedAt === null ? (
                <>
                  <Play className="w-4 h-4 mr-1" /> 继续
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4 mr-1" /> 暂停
                </>
              )}
            </Button>
            <Button
              size="sm"
              className="rounded-xl bg-primary text-primary-foreground font-bold"
              onClick={onFinish}
            >
              <Square className="w-4 h-4 mr-1" /> 结束
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            className="rounded-xl bg-primary text-primary-foreground font-bold"
            onClick={onStart}
          >
            <Play className="w-4 h-4 mr-1" /> 开始
          </Button>
        )}
      </div>
    </motion.li>
  );
}
