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
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { claimTimer, elapsedOf, formatClock, releaseTimer } from "../lib/timer";
import {
  daysLeft,
  loadCountdowns,
  saveCountdowns,
  type ExamCountdown,
} from "../lib/countdowns";
import {
  BookOpen,
  Sprout,
  CalendarDays,
  FileCheck,
  Pause,
  PenLine,
  Play,
  Plus,
  Square,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAddSession } from "../hooks/useQueries";

type FocusMode = "free" | "recite" | "problems" | "mock";

const MODE_CONFIG: Record<FocusMode, { label: string; hint: string; icon: React.ReactNode }> = {
  free: {
    label: "自由专注",
    hint: "阅读 · 写作 · 自我提升",
    icon: <Sprout className="w-5 h-5" />,
  },
  recite: {
    label: "背诵",
    hint: "单词 · 政治 · 大题",
    icon: <BookOpen className="w-5 h-5" />,
  },
  problems: {
    label: "刷题",
    hint: "一章习题 · 错题重做",
    icon: <PenLine className="w-5 h-5" />,
  },
  mock: {
    label: "真题模拟",
    hint: "成套真题 · 考场节奏",
    icon: <FileCheck className="w-5 h-5" />,
  },
};

const DURATION_PRESETS = [15, 25, 45, 60, 90, 120];

// ---- 专注计时器（模块级：切页不丢失） ----
interface FocusTimer {
  mode: FocusMode;
  description: string;
  targetSec: number | null; // null = 不限时，正向计时
  accumulatedSec: number;
  resumedAt: number | null; // null = 暂停中
  clientId?: string; // 幂等键：重试保存时复用，避免重复记录
}
let focusStore: FocusTimer | null = null;

function playChime() {
  try {
    const ctx = new AudioContext();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.25;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  } catch {
    // 音频不可用
  }
}

interface AskRecord {
  mode: FocusMode;
  description: string;
  minutes: number;
  seconds: number;
  clientId: string;
}

export default function FocusPage() {
  const addSession = useAddSession();

  const [mode, setMode] = useState<FocusMode>("free");
  const [description, setDescription] = useState("");
  const [targetMin, setTargetMin] = useState<number | null>(null); // null = 不限时

  const [timer, setTimer] = useState<FocusTimer | null>(focusStore);
  const [, forceTick] = useState(0);
  const [askRecord, setAskRecord] = useState<AskRecord | null>(null);

  // 考试倒计时
  const [countdowns, setCountdowns] = useState<ExamCountdown[]>(loadCountdowns);
  const [cdOpen, setCdOpen] = useState(false);
  const [cdName, setCdName] = useState("");
  const [cdDate, setCdDate] = useState("");

  const persistCountdowns = (list: ExamCountdown[]) => {
    setCountdowns(list);
    saveCountdowns(list);
  };

  const sortedCountdowns = useMemo(
    () => [...countdowns].sort((a, b) => a.date.localeCompare(b.date)),
    [countdowns],
  );

  // 每秒刷新 + 倒计时到点自动结束
  useEffect(() => {
    if (!timer || timer.resumedAt === null) return;
    const iv = setInterval(() => {
      forceTick((n) => n + 1);
      const f = focusStore;
      if (
        f &&
        f.targetSec !== null &&
        elapsedOf(f.accumulatedSec, f.resumedAt) >= f.targetSec
      ) {
        finishFocus(true);
      }
    }, 1000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer]);

  const startFocus = () => {
    if (focusStore) return;
    if (!claimTimer("focus")) {
      toast.error("已有进行中的计时，请先结束它");
      return;
    }
    focusStore = {
      mode,
      description: description.trim(),
      targetSec: targetMin ? targetMin * 60 : null,
      accumulatedSec: 0,
      resumedAt: Date.now(),
    };
    setTimer(focusStore);
  };

  const pauseFocus = () => {
    if (!focusStore || focusStore.resumedAt === null) return;
    focusStore = {
      ...focusStore,
      accumulatedSec: elapsedOf(
        focusStore.accumulatedSec,
        focusStore.resumedAt,
      ),
      resumedAt: null,
    };
    setTimer(focusStore);
  };

  const resumeFocus = () => {
    if (!focusStore || focusStore.resumedAt !== null) return;
    focusStore = { ...focusStore, resumedAt: Date.now() };
    setTimer(focusStore);
  };

  const recordFocus = async (
    recMode: FocusMode,
    recDescription: string,
    minutes: number,
    seconds: number,
    clientId: string,
  ) => {
    const cfg = MODE_CONFIG[recMode];
    const notes = recDescription.trim()
      ? `${cfg.label}：${recDescription.trim()}`
      : cfg.label;
    try {
      await addSession.mutateAsync({
        subjectId: null,
        duration: minutes,
        notes,
        clientId,
      });
      toast.success(`已记录 ${minutes} 分钟专注`);
    } catch {
      // 保存失败不丢时长：恢复为暂停中的草稿，复用同一 clientId 重试
      focusStore = {
        mode: recMode,
        description: recDescription,
        targetSec: null,
        accumulatedSec: seconds,
        resumedAt: null,
        clientId,
      };
      claimTimer("focus");
      setTimer(focusStore);
      toast.error("记录失败，已保留本次时长，可点「结束」重试");
    }
  };

  const finishFocus = (auto = false) => {
    const f = focusStore;
    if (!f) return;
    const seconds = Math.max(1, elapsedOf(f.accumulatedSec, f.resumedAt));
    const clientId =
      f.clientId ??
      (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`);
    focusStore = null;
    releaseTimer("focus");
    setTimer(null);
    if (auto) playChime();
    if (seconds < 60) {
      toast("时间过短，本次不予记录");
      return;
    }
    const minutes = Math.max(1, Math.round(seconds / 60));
    if (seconds < 300) {
      setAskRecord({
        mode: f.mode,
        description: f.description,
        minutes,
        seconds,
        clientId,
      });
      return;
    }
    void recordFocus(f.mode, f.description, minutes, seconds, clientId);
  };

  const handleAddCountdown = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cdName.trim() || !cdDate) {
      toast.error("请填写考试名称和日期");
      return;
    }
    persistCountdowns([
      ...countdowns,
      { id: Date.now().toString(), name: cdName.trim(), date: cdDate },
    ]);
    toast.success("已添加考试倒计时");
    setCdName("");
    setCdDate("");
    setCdOpen(false);
  };

  const removeCountdown = (id: string) => {
    persistCountdowns(countdowns.filter((c) => c.id !== id));
  };

  const runningElapsed = timer
    ? elapsedOf(timer.accumulatedSec, timer.resumedAt)
    : 0;
  const displaySec = timer
    ? timer.targetSec !== null
      ? Math.max(0, timer.targetSec - runningElapsed)
      : runningElapsed
    : 0;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 flex flex-1 flex-col" data-ocid="focus.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <h1 className="page-title">开始专注</h1>
        <p className="text-muted-foreground mt-1">
          选一件想做的事，按自己的节奏开始。
        </p>
      </motion.div>

      {/* 考试倒计时 */}
      {!timer && <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <p className="section-title">
            考试倒计时
          </p>
          <Dialog open={cdOpen} onOpenChange={setCdOpen}>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs rounded-lg"
                data-ocid="focus.add_countdown_button"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> 添加
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-3xl max-w-sm">
              <DialogHeader>
                <DialogTitle className="font-extrabold">
                  添加考试倒计时
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddCountdown} className="space-y-4 mt-2">
                <div className="space-y-1.5">
                  <Label>考试名称</Label>
                  <Input
                    placeholder="例如：考研 / 期末考试"
                    value={cdName}
                    onChange={(e) => setCdName(e.target.value)}
                    className="rounded-xl"
                    autoFocus
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>考试日期</Label>
                  <Input
                    type="date"
                    value={cdDate}
                    onChange={(e) => setCdDate(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={!cdName.trim() || !cdDate}
                  className="w-full rounded-xl bg-primary text-primary-foreground font-bold"
                >
                  添加
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        {sortedCountdowns.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {sortedCountdowns.map((cd) => {
              const d = daysLeft(cd.date);
              return (
                <span
                  key={cd.id}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border",
                    d >= 0
                      ? "bg-secondary border-border text-foreground"
                      : "bg-muted border-border text-muted-foreground opacity-60",
                  )}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  {cd.name}
                  <span className="text-muted-foreground">
                    {d > 0 ? `还有 ${d} 天` : d === 0 ? "就是今天" : "已结束"}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeCountdown(cd.id)}
                    aria-label="删除倒计时"
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>}

      {timer ? (
        /* 进行中 */
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="my-auto mx-auto w-full max-w-md rounded-3xl border border-border bg-card shadow-cat px-5 py-8 flex flex-col items-center"
        >
          <div className="flex items-center gap-2 mb-3 text-base font-bold text-foreground">
            {MODE_CONFIG[timer.mode].icon}
            {MODE_CONFIG[timer.mode].label}
          </div>
          {timer.description && (
            <p className="text-sm text-muted-foreground mb-4">
              {timer.description}
            </p>
          )}
          <div className="mb-6 grid h-48 w-48 sm:h-56 sm:w-56 place-items-center rounded-full p-2"
            style={{ background: timer.targetSec
              ? `conic-gradient(#bd77a2 ${Math.min(1, runningElapsed / timer.targetSec) * 360}deg, #eee4f1 0)`
              : "linear-gradient(135deg, #dec9e5, #f1d6cb)" }}>
            <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-card">
              <span className="text-xs text-muted-foreground mb-1">
                {timer.resumedAt === null ? "已暂停" : timer.targetSec ? "剩余时间" : "已专注"}
              </span>
              <span className="text-4xl sm:text-5xl tracking-tight font-extrabold tabular-nums">{formatClock(displaySec)}</span>
              {timer.targetSec && <span className="mt-2 text-sm text-muted-foreground">共 {timer.targetSec / 60} 分钟</span>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              className="rounded-2xl w-28 h-12 font-bold"
              onClick={timer.resumedAt === null ? resumeFocus : pauseFocus}
            >
              {timer.resumedAt === null ? (
                <>
                  <Play className="w-5 h-5 mr-1" /> 继续
                </>
              ) : (
                <>
                  <Pause className="w-5 h-5 mr-1" /> 暂停
                </>
              )}
            </Button>
            <Button
              className="rounded-2xl w-28 h-12 font-bold bg-primary text-primary-foreground"
              onClick={() => finishFocus(false)}
            >
              <Square className="w-5 h-5 mr-1" /> 结束
            </Button>
          </div>
        </motion.div>
      ) : (
        /* 设置中 */
        <>
          {/* 模式 */}
          <div
            className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"
            data-ocid="focus.mode"
          >
            {(Object.keys(MODE_CONFIG) as FocusMode[]).map((m) => {
              const cfg = MODE_CONFIG[m];
              const selected = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setMode(m)}
                  data-ocid={`focus.${m}.tab`}
                  className={cn(
                    "rounded-2xl border p-4 text-left transition-all",
                    selected
                      ? "border-primary bg-primary/10"
                      : "border-border bg-card hover:bg-sidebar-accent",
                  )}
                >
                  <div className="text-primary mb-2">{cfg.icon}</div>
                  <p className="font-bold text-foreground text-sm">
                    {cfg.label}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {cfg.hint}
                  </p>
                </button>
              );
            })}
          </div>

          {/* 时长 */}
          <div className="bg-card rounded-3xl border border-border p-5 mb-4">
            <p className="section-title mb-3">专注时长</p>
            <div className="flex flex-wrap gap-2">
              {DURATION_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTargetMin(m)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-sm font-semibold border transition-colors",
                    targetMin === m
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted text-muted-foreground border-border hover:bg-sidebar-accent",
                  )}
                >
                  {m} 分钟
                </button>
              ))}
              <button
                type="button"
                onClick={() => setTargetMin(null)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-sm font-semibold border transition-colors",
                  targetMin === null
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-muted text-muted-foreground border-border hover:bg-sidebar-accent",
                )}
              >
                不限时
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              {targetMin === null
                ? "不限时将正向计时，到点不会自动结束"
                : "到点自动结束并记录"}
            </p>
          </div>

          {/* 描述 */}
          <div className="bg-card rounded-3xl border border-border p-5 mb-6">
            <Label className="text-sm font-bold text-foreground mb-2 block">
              专注描述（可选）
            </Label>
            <Input
              placeholder="例如：读完第三章、练习六级阅读"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-xl"
              data-ocid="focus.description.input"
            />
          </div>

          <Button
            onClick={startFocus}
            className="w-full sm:w-52 sm:self-end rounded-2xl bg-primary text-foreground font-bold py-5 shadow-cat-pink hover:opacity-90"
            data-ocid="focus.start_button"
          >
            <Play className="w-5 h-5 mr-2" /> 开始专注
          </Button>
        </>
      )}

      {/* 1~5 分钟询问是否记录 */}
      <AlertDialog
        open={askRecord !== null}
        onOpenChange={(open) => !open && setAskRecord(null)}
      >
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>记录这次专注？</AlertDialogTitle>
            <AlertDialogDescription>
              本次专注 {askRecord?.minutes} 分钟，是否记入历史记录？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">不记录</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-primary text-primary-foreground hover:opacity-90"
              onClick={async () => {
                if (askRecord) {
                  await recordFocus(
                    askRecord.mode,
                    askRecord.description,
                    askRecord.minutes,
                    askRecord.seconds,
                    askRecord.clientId,
                  );
                }
                setAskRecord(null);
              }}
            >
              记录
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
