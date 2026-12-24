import { totals, shortTime } from "../lib/focusItems";
import { validRecords } from "../lib/focusRange";
import { useGetSessions } from "../hooks/useQueries";
import { restoreTask, markDone, recordRound } from "../api/client";
import { useQueryClient } from "@tanstack/react-query";
import { reliableWrites } from "../api/client";
import { startExclusive, snapshot, storeTimer, watchTimer, type RunningTimer } from "../lib/timerRecovery";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { getActiveAccount } from "../lib/account";
import {
  Check, ChevronLeft, ChevronDown, ChevronRight, Clock3, Ellipsis, Folder, FolderPlus, Inbox, Layers, ListTodo, Pencil, Search,
  Pause,
  Play,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import "./plan.css";
import { useCompactDialogViewport } from "../hooks/useCompactDialogViewport";
import { toast } from "sonner";
import {palette,itemColor} from "../lib/focusItems";
import type { Task, Subject } from "../api/types";
import { useAuth } from "../hooks/useAuth";
import type { ReminderDraftRequest, ReminderLink } from "../lib/reminders";
import {
  useAddSubject,
  useCreateTask,

  useDeleteTask,
  useGetSubjects,
  useGetTasks,
  useUpdateSubject,
  useUpdateTask,
} from "../hooks/useQueries";

// ---- 任务计时器（模块级：按账号保留，切页不丢失，账号间互不可见） ----
// 同一账号只允许一个保存中的结束操作，避免重复提交与互相覆盖。
const finishingTimers = new Set<string>();

function timerFor(account: string | null): RunningTimer | null {
  const saved = snapshot(account);
  return saved?.kind === "task" ? saved.timer : null;
}

function currentTimer(): RunningTimer | null {
  return timerFor(getActiveAccount());
}

function saveTimerFor(account: string | null, timer: RunningTimer | null) {
  storeTimer(account, timer ? { kind: "task", timer } : null);
  // 写入后由快照本身持有互斥，释放同步启动时的临时占用。
  releaseTimer("task", account);
}

function saveTimer(timer: RunningTimer | null) {
  saveTimerFor(getActiveAccount(), timer);
}

export function startTaskTimer(taskId: number) {
  return startExclusive(() => beginTask(taskId));
}

function beginTask(taskId: number) {
  if (currentTimer()) {
    toast.error("已有进行中的任务，请先结束它");
    return false;
  }
  if (!claimTimer("task")) {
    toast.error("「开始专注」正在计时，请先结束它");
    return false;
  }
  saveTimer({ taskId, roundId: crypto.randomUUID(), accumulatedSec: 0, resumedAt: Date.now() });
  return true;
}

const UNGROUPED = "__none";
const ALL_TASKS = "__all";

export default function PlanPage({onFree,prefill,onSchedule,reminderTask}:{onFree:()=>void;prefill:{title:string;minutes:number}|null;onSchedule:(r:ReminderDraftRequest)=>void;reminderTask:Extract<ReminderLink,{kind:"task"}>|null}) {
  const {username}=useAuth();
  const { data: tasks, isFetchedAfterMount, isFetching, isLoading, isError, refetch } = useGetTasks("todo");
  const collectionsQuery = useGetSubjects();
  const catalog = collectionsQuery.data ?? [];
  const collections = catalog.filter(s=>!s.archived);
  const [color,setColor] = useState<string>(palette[0][0]);
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const qc = useQueryClient();
  const completed = useGetTasks("done");
  const [archive,showArchive]=useState(false);
  const sessions=useGetSessions();
  const now=Date.now();
  const summary=totals(validRecords(sessions.data??[],now),Math.floor((now+28800000)/86400000));
  async function restore(task:Task){
    const owner=getActiveAccount();
    try{
      await restoreTask(task);
      if(owner===getActiveAccount())showArchive(false);
    }catch{toast.error("恢复失败，请刷新重试")}
    finally{await qc.invalidateQueries({queryKey:[owner]})}
  }
  const [timerMode,setTimerMode] = useState<"up"|"down">("down");
  const [saving,setSaving] = useState(false);
  async function checkTask(id:number) {
    const owner = getActiveAccount();
    if(currentTimer()?.taskId===id) return;
    try {
      await markDone(id);
      await qc.invalidateQueries({queryKey:[owner]});
    } catch {toast.error("未确认完成，请重试");}
  }
  const createCollection = useAddSubject();

  const updateSubject = useUpdateSubject();
  const [filter, setFilter] = useState(ALL_TASKS);
  const [collectionSearch, setCollectionSearch] = useState("");
  const [collectionsExpanded, setCollectionsExpanded] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerViewport = useCompactDialogViewport(pickerOpen, 20);
  const [editingCollection, setEditingCollection] = useState<Subject | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    { kind: "task"; item: Task } | null
  >(null);

  const [timer, setTimer] = useState<RunningTimer | null>(() => currentTimer());
  useEffect(() => watchTimer(() => setTimer(currentTimer())), []);
  const [, forceTick] = useState(0);

  // 新建/编辑待办表单
  const submission = useRef<{fingerprint:string; id:string} | null>(null);
  const [taskOpen, setTaskOpen] = useState(!!prefill);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [title, setTitle] = useState(prefill?.title ?? "");
  const [description, setDescription] = useState("");
  const [minutesStr, setMinutesStr] = useState(String(prefill?.minutes ?? 45));
  const [subjectId, setSubjectId] = useState<string>(UNGROUPED);

  // 新建事项表单
  const [collectionOpen, setCollectionOpen] = useState(false);
  const editorViewport = useCompactDialogViewport(taskOpen || collectionOpen, 20);
  const [collectionName, setCollectionName] = useState("");

  // 仅在重新获取待办成功后释放已完成或已删除任务，不能用空缓存判断。
  useEffect(() => {
    if (!timer || !isFetchedAfterMount || isFetching || isError || !tasks) return;
    if (!tasks.some(t => t.id === timer.taskId) && currentTimer()?.taskId === timer.taskId) {
      saveTimer(null);
      setTimer(null);
    }
  }, [timer, tasks, isFetchedAfterMount, isFetching, isError]);

  // 每秒刷新计时显示
  useEffect(() => {
    if (!timer || timer.resumedAt === null) return;
    const iv = setInterval(() => forceTick((n) => n + 1), 1000);
    return () => clearInterval(iv);
  }, [timer]);

  const startTimer = async (taskId: number) => {
    if (await startTaskTimer(taskId)) setTimer(currentTimer());
  };

  const pauseTimer = () => {
    const t = currentTimer();
    if (!t || t.taskId !== timer?.taskId || t.resumedAt === null) return;
    saveTimer({
      ...t,
      accumulatedSec: elapsedOf(t.accumulatedSec, t.resumedAt),
      resumedAt: null,
    });
    setTimer(currentTimer());
  };

  const resumeTimer = () => {
    const t = currentTimer();
    if (!t || t.taskId !== timer?.taskId || t.resumedAt !== null) return;
    saveTimer({ ...t, resumedAt: Date.now() });
    setTimer(currentTimer());
  };

  const finishTimer = async () => {
    const owner = getActiveAccount();
    const ownerKey = owner ?? "";
    if (finishingTimers.has(ownerKey)) return;
    const t = currentTimer();
    if (!t || t.taskId !== timer?.taskId) return;
    finishingTimers.add(ownerKey);
    const item=tasks?.find(x=>x.id===t.taskId);
    if(!item){finishingTimers.delete(ownerKey);return;}
    const elapsed=elapsedOf(t.accumulatedSec,t.resumedAt);
    const seconds=item.timerMode==="up" ? elapsed : Math.min(elapsed,item.plannedMinutes*60);
    if(seconds<60){
      finishingTimers.delete(ownerKey);
      saveTimer(null);
      setTimer(null);
      toast.info("不足 1 分钟，未计入专注时长");
      return;
    }
    const duration=Math.round(seconds/60);
    const roundId=t.roundId??crypto.randomUUID();
    const paused={...t,roundId,accumulatedSec:seconds,resumedAt:null,retryOnly:true};
    saveTimerFor(owner,paused);
    setTimer(paused);
    setSaving(true);
    try {
      await recordRound(t.taskId,duration,roundId);
      if(timerFor(owner)?.roundId===roundId) saveTimerFor(owner,null);
      if(getActiveAccount()===owner) {
        setTimer(currentTimer());
        toast.success(`已记录 ${duration} 分钟，待办可继续专注`);
      }
      await qc.invalidateQueries({queryKey:[owner]});
    } catch {
      if(getActiveAccount()===owner) toast.error("保存未确认，已保留计时，请重试");
    } finally {
      setSaving(false);
      finishingTimers.delete(ownerKey);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const minutes = timerMode==="up" ? 25 : Number(minutesStr);
    if (!title.trim() || !Number.isSafeInteger(minutes) || minutes <= 0) {
      toast.error("请填写待办名称和时长");
      return;
    }
    const input = {
      title: title.trim(),
      description: description.trim() || null,
      timerMode, plannedMinutes: minutes,
      subjectId: subjectId === UNGROUPED ? null : Number(subjectId),
    };
    try {
      if (editingTask) {
        await updateTask.mutateAsync({ taskId: editingTask.id, patch: reliableWrites ? { ...input, expectedVersion: editingTask.version } : input });
        toast.success(`已更新「${input.title}」`);
      } else {
        if (reliableWrites) {
          const fingerprint = JSON.stringify([getActiveAccount(), input]);
          if (submission.current?.fingerprint !== fingerprint) {
            submission.current = { fingerprint, id: crypto.randomUUID() };
          }
          await createTask.mutateAsync({ ...input, clientRequestId: submission.current.id });
          submission.current = null;
        } else {
          await createTask.mutateAsync(input);
        }
        if (filter !== ALL_TASKS && filter !== subjectId) setFilter(subjectId);
        toast.success(`已添加「${input.title}」`);
      }
      setTitle("");
      setDescription("");
      setMinutesStr("45");
      setSubjectId(UNGROUPED);
      setEditingTask(null);
      setTaskOpen(false);showArchive(false);
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 409) {
        void refetch();
        toast.error("任务已在别处更改，请保留你的修改，重新打开后核对。");
        return;
      }
      toast.error(editingTask ? "更新任务失败" : reliableWrites ? "未确认添加结果，请保留表单并重试" : "添加任务失败");
    }
  };

  const openEditTask = (task: Task) => {
    setEditingTask(task);
    setTimerMode(task.timerMode??"down");
    setTitle(task.title);
    setDescription(task.description ?? "");
    setMinutesStr(String(task.plannedMinutes));
    setSubjectId(task.subjectId == null ? UNGROUPED : String(task.subjectId));
    setTaskOpen(true);
  };

  const closeTaskDialog = () => {
    submission.current = null;
    setEditingTask(null);
    setTitle("");
    setDescription("");
    setMinutesStr("45");
    setSubjectId(UNGROUPED);
  };

  const handleAddCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectionName.trim()) return;
    try {
      if(catalog.some(s=>s.id!==editingCollection?.id && s.name.trim()===collectionName.trim())) return toast.error("事项已存在");
      if (editingCollection) {
        await updateSubject.mutateAsync({...editingCollection,name:collectionName.trim(),color});
        toast.success("事项已更新");
      } else {
        const id = await createCollection.mutateAsync({name:collectionName.trim(),color,dailyGoal:null});
        if(taskOpen) setSubjectId(String(id)); else setFilter(String(id));
        setCollectionSearch("");
        setCollectionsExpanded(true);
        toast.success(`已创建事项「${collectionName.trim()}」`);
      }
      setEditingCollection(null);
      setCollectionName("");
      setCollectionOpen(false);
    } catch {
      toast.error("创建事项失败");
    }
  };

  const toggleArchive = async (item: Subject) => {
    try {
      await updateSubject.mutateAsync({...item, archived:!item.archived});
      if(filter===String(item.id)) setFilter(ALL_TASKS);
    } catch { toast.error("事项更新失败"); }
  };

  const handleDeleteTask = async (task: Task) => {
    if (currentTimer()?.taskId === task.id) {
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
        patch: { subjectId: nextCollectionId, expectedVersion: reliableWrites ? task.version : undefined },
      });
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 409) {
        void refetch();
        toast.error("任务已在别处更改，请核对后再移动");
        return;
      }
      toast.error("移动失败");
    }
  };

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const task of tasks ?? []) {
      const key = String(task.subjectId ?? UNGROUPED);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [tasks]);
  useEffect(()=>{if(reminderTask){setFilter(ALL_TASKS);showArchive(false)};},[reminderTask]);
  useEffect(()=>{if(reminderTask&&tasks?.some(t=>t.id===reminderTask.taskId)&&filter===ALL_TASKS){const id=requestAnimationFrame(()=>document.getElementById("sf-reminder-task-"+reminderTask.taskId)?.scrollIntoView({block:"nearest"}));return ()=>cancelAnimationFrame(id);}},[reminderTask,tasks,filter]);
  const selected = collections.find((c) => String(c.id) === filter);
  const visibleTasks = (tasks ?? []).filter((t) => filter === ALL_TASKS || String(t.subjectId ?? UNGROUPED) === filter);
  const runningTask = (tasks ?? []).find((t) => t.id === timer?.taskId);
  const hiddenRunningTask = runningTask && !visibleTasks.some((t) => t.id === runningTask.id);
  const filterName = filter === ALL_TASKS ? "全部待办" : filter === UNGROUPED ? "未关联" : selected?.name ?? "事项";
  const chooseCollection = (id: string) => { setFilter(id); setPickerOpen(false); };
  const openTask = () => {
    setTimerMode("down");
    setEditingTask(null);
    setTitle("");
    setDescription("");
    setMinutesStr("45");
    setSubjectId(filter === ALL_TASKS ? UNGROUPED : filter);
    setTaskOpen(true);
  };
  const openCollection = (item: Subject | null = null) => {
    setPickerOpen(false);
    setEditingCollection(item);
    setColor(item ? palette.find(p=>p[0]===item.color)?.[0] ?? itemColor(item.name)[0] :
      (palette.find(p=>!catalog.some(s=>s.color===p[0]))??palette[catalog.length%palette.length])[0]);
    setCollectionName(item?.name ?? "");
    setCollectionOpen(true);
  };
  const filteredCollections = collections.filter((c) => c.name.toLocaleLowerCase().includes(collectionSearch.trim().toLocaleLowerCase()));
  const collectionPanel = (
    <div className="sf-plan-collection-panel">
      <div className="sf-plan-collection-fixed">
        {[{ id: ALL_TASKS, label: "全部待办", icon: Layers, count: tasks?.length ?? 0 },
          { id: UNGROUPED, label: "未关联", icon: Inbox, count: counts.get(UNGROUPED) ?? 0 }].map((item) => (
          <button key={item.id} type="button" className="sf-plan-collection-row" aria-pressed={filter === item.id}
            onClick={() => chooseCollection(item.id)}>
            <item.icon size={18} /><span>{item.label}</span><small>{item.count}</small>
          </button>
        ))}
      </div>
      <div className="sf-plan-collection-divider" />
      <button type="button" className="sf-plan-collection-heading" aria-expanded={collectionsExpanded}
        onClick={() => setCollectionsExpanded((v) => !v)}>
        {collectionsExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <span>事项 · {collections.length}</span>
      </button>
      {collectionsExpanded && (
        <>
          {(collections.length > 5 || collectionSearch) && <div className="sf-plan-search">
            <Search size={16} aria-hidden="true" />
            <Input aria-label="搜索事项" placeholder="搜索事项" value={collectionSearch} onChange={(e) => setCollectionSearch(e.target.value)} />
          </div>}
          <div className="sf-plan-collection-list">
            {collectionsQuery.isLoading ? <p className="sf-plan-muted">正在加载事项…</p> :
              collectionsQuery.isError ? <button type="button" onClick={() => void collectionsQuery.refetch()} className="sf-plan-muted">事项读取失败，点击重试</button> :
              !collections.length ? <p className="sf-plan-muted">暂无事项</p> :
              !filteredCollections.length ? <p className="sf-plan-muted">没有匹配的事项</p> :
              filteredCollections.map((c) => (
                <div key={c.id} className="sf-plan-collection-item" data-selected={filter === String(c.id)}>
                  <button type="button" className="sf-plan-collection-row" aria-pressed={filter === String(c.id)} onClick={() => chooseCollection(String(c.id))}>
                    <span style={{color:c.color}}>●</span><span title={c.name}>{c.name}</span><small>{counts.get(String(c.id)) ?? 0}</small>
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" className="sf-plan-more" aria-label={`管理事项 ${c.name}`}><Ellipsis size={18} /></button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-xl">
                      <DropdownMenuItem onSelect={() => openCollection(c)}><Pencil size={16} /> 编辑</DropdownMenuItem>
                      <DropdownMenuItem disabled={updateSubject.isPending} onSelect={()=>void toggleArchive(c)}>
                        <Inbox size={16} /> 归档
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))}
          </div>
        </>
      )}
      {catalog.some(c=>c.archived)&&<details><summary>已归档</summary>
        {catalog.filter(c=>c.archived).map(c=><button key={c.id} type="button" className="sf-plan-collection-row" disabled={updateSubject.isPending} onClick={()=>void toggleArchive(c)}><span>{c.name}</span>恢复</button>)}
      </details>}
      <Button type="button" variant="outline" className="sf-plan-new-collection sf-plan-secondary" data-ocid="plan.open_collection_modal_button" onClick={() => openCollection()}>
        <FolderPlus size={18} /> 新建事项
      </Button>
    </div>
  );

  const elapsed=timer ? elapsedOf(timer.accumulatedSec,timer.resumedAt):0;
  const target=runningTask && runningTask.timerMode!=="up" ? runningTask.plannedMinutes*60 : 0;
  const expired=!!target && elapsed>=target;
  useEffect(()=>{
    if(expired && timer?.resumedAt!=null && !saving) void finishTimer();
  },[expired,timer,saving]);
  if(timer && runningTask) return <div className="sf-page-container sf-focus-page py-8">
    <section className="my-auto mx-auto w-full max-w-md rounded-3xl border border-border sf-a1-card shadow-cat px-5 py-8 flex flex-col items-center">

      <h1 className="text-xl font-bold my-4 break-all">{runningTask.title}</h1>
      <div className="mb-6 grid h-48 w-48 sm:h-56 sm:w-56 rounded-full p-2 bg-primary/20"
        style={target?{background:`conic-gradient(#8B63CC ${Math.min(1,elapsed/target)*360}deg,#E9E7F3 0)`}:undefined}>
        <div className="flex flex-col items-center justify-center rounded-full bg-white">
          <span>{saving?"保存中":timer.retryOnly?"待重试":timer.resumedAt===null?"已暂停":target?"剩余时间":"已专注"}</span>
          <strong className="text-4xl tabular-nums">{formatClock(target?Math.max(0,target-elapsed):elapsed)}</strong>
        </div>
      </div>
      <div className="flex gap-3">
        {!timer.retryOnly && <Button variant="outline" style={{background:"#f4eafd",color:"#734aae"}} onClick={timer.resumedAt===null?resumeTimer:pauseTimer}>{timer.resumedAt===null?"继续":"暂停"}</Button>}
        <Button style={{background:"#8058bf",color:"white"}} disabled={saving} onClick={()=>void finishTimer()}>{timer.retryOnly?"重试保存":"结束并记录"}</Button>
      </div>
    </section>
  </div>;
  return (
    <div className="sf-page-container sf-plan-page max-md:p-6 w-full" data-ocid="plan.page">
      <header className="sf-plan-header">
        <h1 className="page-title">专注</h1>
        <div className="flex items-center gap-2">
          <Button className="sf-plan-secondary" onClick={onFree}>自由专注</Button>
          <Button className="sf-new-item" data-ocid="plan.open_task_modal_button" onClick={openTask} disabled={collectionsQuery.isLoading || isLoading}>＋ 新建待办</Button>
        </div>
      </header>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="sf-compact-dialog sf-collection-dialog rounded-3xl" style={pickerViewport}>
          <DialogHeader><DialogTitle>管理事项</DialogTitle></DialogHeader>
          {collectionPanel}
        </DialogContent>
      </Dialog>
      <Dialog open={collectionOpen} onOpenChange={(open) => { setCollectionOpen(open); if (!open) setEditingCollection(null); }}>
          <DialogContent className="sf-compact-dialog sf-plan-editor" style={editorViewport}
            onOpenAutoFocus={e=>{if(window.matchMedia("(max-width:767px)").matches)e.preventDefault();}}>
            <DialogHeader>
              <DialogTitle className="font-extrabold">{editingCollection ? "编辑事项" : "新建事项"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddCollection} className="sf-profile-form">
              <div className="sf-profile-fields">
              <div className="space-y-1.5">
                <Label>事项名称</Label>
                <Input
                  maxLength={20} placeholder="事项名称"
                  value={collectionName}
                  onChange={(e) => setCollectionName(e.target.value)}
                  className="rounded-xl"
                />
                <div className="flex flex-wrap gap-2 pt-2">
                  {palette.map(([hex],i)=><button type="button" key={hex} aria-label={`颜色 ${i+1}`} aria-pressed={hex===color}
                    className="h-6 w-6 rounded-full" style={{background:hex,outline:hex===color?"2px solid currentColor":undefined,outlineOffset:2}} onClick={()=>setColor(hex)}/>)}
                </div>
              </div>
              </div>
              <div className="sf-editor-actions">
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
                  disabled={!collectionName.trim() || createCollection.isPending || updateSubject.isPending}
                  className="flex-1 rounded-xl bg-primary text-primary-foreground font-bold"
                >
                  {editingCollection ? "保存" : "创建"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        <Dialog open={taskOpen} onOpenChange={(open) => { setTaskOpen(open); if (!open) closeTaskDialog(); }}>
          <DialogContent className="sf-compact-dialog sf-plan-editor" style={editorViewport}
            onOpenAutoFocus={e=>{if(window.matchMedia("(max-width:767px)").matches)e.preventDefault();}}>
            <DialogHeader>
              <DialogTitle className="font-extrabold">{editingTask ? "编辑待办" : "新建待办"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddTask} className="sf-profile-form">
              <div className="sf-profile-fields">
              <div className="space-y-1.5">
                <Label>待办名称</Label>
                <Input
                  placeholder="待办名称"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>详细描述（可选）</Label>
                <Textarea
                  placeholder="备注"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="rounded-xl resize-none"
                  rows={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label>计时方式</Label>
                <div className="sf-tabs">
                  <button type="button" aria-pressed={timerMode==="up"} onClick={()=>setTimerMode("up")}>正向计时</button>
                  <button type="button" aria-pressed={timerMode==="down"} onClick={()=>setTimerMode("down")}>倒计时</button>
                </div>
                {timerMode==="down" && <><Label>倒计时时长（分钟）</Label>
                <Input
                  type="number"
                  min="1"
                  placeholder="例如：45"
                  value={minutesStr}
                  onChange={(e) => setMinutesStr(e.target.value)}
                  className="rounded-xl"
                />
              </>} </div>
              <div className="space-y-1.5">
                <Label>所属事项（可选）</Label>
                <Select value={subjectId} onValueChange={setSubjectId}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value={UNGROUPED}>未关联</SelectItem>
                    {catalog.filter(c=>!c.archived || String(c.id)===subjectId).map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button type="button" className="text-sm text-primary" onClick={()=>openCollection()}>＋ 新建事项</button>
              </div>
              </div>
              <div className="sf-editor-actions">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-xl"
                  onClick={() => { setTaskOpen(false); closeTaskDialog(); }}
                >
                  取消
                </Button>
                <Button
                  type="submit"
                  disabled={
                    !title.trim() ||
                    (timerMode==="down" && !(Number(minutesStr)>0)) ||
                    createTask.isPending ||
                    updateTask.isPending
                  }
                  className="flex-1 rounded-xl bg-primary text-primary-foreground font-bold"
                >
                  {editingTask ? "保存" : "添加"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>删除待办？</AlertDialogTitle>
            <AlertDialogDescription>确定删除「{pendingDelete?.item.title}」？</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (pendingDelete?.kind === "task") void handleDeleteTask(pendingDelete.item);
            }}>删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="sf-plan-workspace">
        <section className="sf-plan-task-panel" aria-label="待办任务">
          <div className="sf-items-head">
            <div className="sf-tabs">
              <button aria-pressed={!archive} onClick={()=>showArchive(false)}>待办</button>
              <button aria-pressed={archive} onClick={()=>showArchive(true)}>已归档</button>
            </div>
            {sessions.data&&<span>今日专注 {shortTime(summary.minutes)} · {summary.count} 次</span>}
          </div>
          <div className="sf-plan-toolbar">
            <div className="sf-item-groups">
              {[{id:ALL_TASKS,name:"全部"},...collections,{id:UNGROUPED,name:"未关联"}].map(g=>
                <button key={g.id} aria-pressed={filter===String(g.id)} onClick={()=>chooseCollection(String(g.id))}>{g.name}</button>)}
            </div>
            <button className="sf-manage" onClick={()=>setPickerOpen(true)}>管理事项</button>
          </div>
          {archive ? (completed.isLoading?<Skeleton className="h-20"/>:completed.isError?<button onClick={()=>void completed.refetch()}>重新加载</button>:
            <div className="sf-archives">{(completed.data??[]).filter(t=>filter===ALL_TASKS||String(t.subjectId??UNGROUPED)===filter)
              .sort((a,b)=>(b.completedAt??0)-(a.completedAt??0)).map(t=>{
                const log=summary.byTask.get(t.id);
                return <div className="sf-archived" key={t.id}>
                  <div><strong>{t.title}</strong><small>{t.completedAt?new Date(t.completedAt).toLocaleDateString("zh-CN",{timeZone:"Asia/Shanghai"}):""}
                    {sessions.data&&" · "+(log?.count??0)+" 次 · "+shortTime(log?.minutes??0)}</small></div>
                  <span>{catalog.find(c=>c.id===t.subjectId)?.name??"未关联"}</span>
                  <Button className="sf-plan-secondary" onClick={()=>void restore(t)}>恢复</Button>
                  <button className="sf-plan-more" aria-label={"删除 "+t.title} onClick={()=>setPendingDelete({kind:"task",item:t})}><Trash2 size={16}/></button>
                </div>})}</div>) : <>
          {hiddenRunningTask && <button type="button" className="sf-plan-running-link" onClick={() => chooseCollection(String(runningTask.subjectId ?? UNGROUPED))}>
            <Clock3 size={16} /> 正在计时：{runningTask.title} · 返回任务 <ChevronRight size={16} />
          </button>}
          {isLoading ? (
            <div className="space-y-3" data-ocid="plan.loading_state">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
            </div>
          ) : isError ? (
            <div className="sf-plan-empty" role="alert"><p>任务暂时无法读取</p><Button variant="outline" onClick={() => void refetch()}>重新加载</Button></div>
          ) : visibleTasks.length === 0 ? (
            <button type="button" className="sf-plan-add-task sf-plan-secondary" onClick={openTask}>＋ 新建待办</button>
          ) : (
            <ul className="sf-plan-task-list" key={filter}>
              <AnimatePresence initial={false}>
                {visibleTasks.map((task) => (
                  <TaskCard today={sessions.data?summary.byTask.get(task.id)?.today??0:undefined} onDone={()=>checkTask(task.id)} key={task.id} task={task} collections={catalog}
                    timer={timer && timer.taskId === task.id ? timer : null}
                    reminderTarget={reminderTask?.taskId===task.id}
                    onSchedule={username?()=>onSchedule({title:task.title,link:{kind:"task",taskId:task.id,owner:username}}):undefined}
                    onStart={() => startTimer(task.id)} onPause={pauseTimer} onResume={resumeTimer} onFinish={finishTimer}
                    onDelete={() => setPendingDelete({ kind: "task", item: task })}
                    onEdit={() => openEditTask(task)}
                    onMove={(v) => handleMoveTask(task, v)} />
                ))}
              </AnimatePresence>
            </ul>
          )}
          </>}
        </section>
      </div>
    </div>
  );
}

function TaskCard({onDone,today,
  task,
  collections,
  timer,
  onStart,
  onPause,
  onResume,
  onFinish,
  onDelete,
  onEdit,
  onMove,
  onSchedule,
  reminderTarget,
}: {
  task: Task;
  collections: Subject[];
  timer: RunningTimer | null;
  onDone: () => void;
  today?:number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onDelete: () => void;
  onEdit: () => void;
  onMove: (value: string) => void;
  onSchedule?:()=>void;
  reminderTarget:boolean;
}) {
  const [moving, setMoving] = useState(false);
  const moveRef = useRef<HTMLDivElement>(null);
  const switchMenu = (next: boolean) => {
    setMoving(next);
    requestAnimationFrame(() => moveRef.current?.focus());
  };
  const elapsedSec = timer ? elapsedOf(timer.accumulatedSec, timer.resumedAt) : 0;
  const over = timer ? elapsedSec >= task.plannedMinutes * 60 : false;

  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className="sf-plan-task-row" id={"sf-reminder-task-"+task.id} data-reminder-target={reminderTarget}
    >
      <div className="sf-plan-task-main">
        <div className="sf-plan-task-info min-w-0">
          <p className="sf-plan-task-title font-bold text-foreground break-words">{task.title}</p>
          <small className="text-muted-foreground">{collections.find(c=>c.id===task.subjectId)?.name??"未关联"}</small>
          {task.description && (
            <p className="text-sm text-muted-foreground mt-0.5 break-words">
              {task.description}
            </p>
          )}
        </div>
        <div className="sf-plan-task-meta text-xs text-muted-foreground">
          <p>{task.timerMode==="up"?"正向计时":`倒计时 ${task.plannedMinutes} 分钟`}</p>
          {over && <p>已超过计划时长</p>}
        </div>
        <p className="sf-plan-task-collection text-xs text-muted-foreground">{today!==undefined?"今日 "+shortTime(today):""}</p>
        <div className="sf-plan-task-actions">
          {!timer && (
            <Button size="sm" className="sf-plan-start rounded-xl bg-primary text-primary-foreground font-bold" onClick={onStart}>
              开始
            </Button>
          )}
          <DropdownMenu onOpenChange={(open) => { if (!open) setMoving(false); }}>
            <DropdownMenuTrigger asChild>
              <button type="button" className="sf-plan-more" aria-label={`管理任务 ${task.title}`}><Ellipsis size={18} /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={6} collisionPadding={12} className="sf-task-menu"
              aria-label={moving ? "选择事项" : "任务操作"}
              onKeyDown={(e) => {
                if (moving && (e.key === "ArrowLeft" || e.key === "Escape")) {
                  e.preventDefault();
                  switchMenu(false);
                }
              }}>
              {moving ? <>
                <DropdownMenuItem className="sf-task-back" ref={moveRef} onSelect={(e) => {
                  e.preventDefault();
                  switchMenu(false);
                }}>
                  <ChevronLeft /> 更改事项
                </DropdownMenuItem>
                {[{ id: null, name: "未关联" }, ...collections.filter(c=>!c.archived)].map((c) => {
                  const current = (task.subjectId ?? null) === c.id;
                  return (
                    <DropdownMenuItem key={c.id ?? UNGROUPED} disabled={current}
                      aria-current={current || undefined}
                      onSelect={() => onMove(c.id === null ? UNGROUPED : String(c.id))}>
                      {c.id === null ? <Inbox /> : <Folder />}
                      <span className="truncate" title={c.name}>{c.name}</span>
                      {current && <Check />}
                    </DropdownMenuItem>
                  );
                })}
              </> : <>
                <DropdownMenuItem disabled={!!timer} onSelect={onDone}>完成并归档</DropdownMenuItem>
                <DropdownMenuItem onSelect={onEdit}><Pencil /> 编辑待办</DropdownMenuItem>
                {onSchedule && <DropdownMenuItem onSelect={onSchedule}><Clock3 /> 设置学习提醒</DropdownMenuItem>}
                <DropdownMenuItem ref={moveRef} onSelect={(e) => {
                  e.preventDefault();
                  switchMenu(true);
                }}>
                  <Folder /> 更改事项 <ChevronRight />
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!!timer} className="sf-task-remove" onSelect={onDelete}>
                  <Trash2 /> 删除任务
                </DropdownMenuItem>
              </>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {timer && <div className="sf-plan-timer-actions">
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
      </div>}
    </motion.li>
  );
}
