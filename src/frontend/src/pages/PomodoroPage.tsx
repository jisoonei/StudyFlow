import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Pause, Play, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAddSession, useGetSubjects } from "../hooks/useQueries";

type TimerMode = "work" | "shortBreak" | "longBreak";

const MODE_CONFIG: Record<
  TimerMode,
  { label: string; seconds: number; emoji: string; color: string }
> = {
  work: {
    label: "专注时间 🐾",
    seconds: 25 * 60,
    emoji: "📚",
    color: "#FFB7C5",
  },
  shortBreak: {
    label: "小憩一下！😸",
    seconds: 5 * 60,
    emoji: "😴",
    color: "#C8B4E3",
  },
  longBreak: {
    label: "长休息！🌸",
    seconds: 15 * 60,
    emoji: "🌙",
    color: "#FFD1A9",
  },
};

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
  } catch (_) {
    // Audio not available
  }
}

function formatTime(secs: number) {
  const m = Math.floor(secs / 60)
    .toString()
    .padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

const CAT_MOODS = {
  work: "( =ↀωↀ=)",
  shortBreak: "(=^-ω-^=)",
  longBreak: "(=ΦωΦ=)",
};

export default function PomodoroPage() {
  const [mode, setMode] = useState<TimerMode>("work");
  const [secsLeft, setSecsLeft] = useState(MODE_CONFIG.work.seconds);
  const [running, setRunning] = useState(false);
  const [pomodoroCount, setPomodoroCount] = useState(0);
  const [subjectId, setSubjectId] = useState<string>("");
  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [notes, setNotes] = useState("");

  const { data: subjects = [] } = useGetSubjects();
  const addSession = useAddSession();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const totalSecs = MODE_CONFIG[mode].seconds;
  const config = MODE_CONFIG[mode];
  const progress = ((totalSecs - secsLeft) / totalSecs) * 100;
  const circumference = 2 * Math.PI * 110;
  const strokeDash = circumference - (progress / 100) * circumference;

  const stopTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    setRunning(false);
  }, []);

  const onTimerEnd = useCallback(() => {
    stopTimer();
    playChime();
    if (mode === "work") {
      const next = pomodoroCount + 1;
      setPomodoroCount(next);
      toast.success(`专注完成！🎉 第 ${next} 个番茄钟`);
      setLogDialogOpen(true);
    } else {
      toast.success("休息结束！继续专注吧 🐾");
      setMode("work");
      setSecsLeft(MODE_CONFIG.work.seconds);
    }
  }, [mode, pomodoroCount, stopTimer]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSecsLeft((prev) => {
          if (prev <= 1) {
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  useEffect(() => {
    if (secsLeft === 0 && running) {
      onTimerEnd();
    }
  }, [secsLeft, running, onTimerEnd]);

  const handleModeChange = (m: TimerMode) => {
    stopTimer();
    setMode(m);
    setSecsLeft(MODE_CONFIG[m].seconds);
  };

  const handleReset = () => {
    stopTimer();
    const elapsed = totalSecs - secsLeft;
    // Only ask when a work session was partially completed (started but not finished)
    if (mode === "work" && elapsed > 0 && elapsed < totalSecs) {
      setResetDialogOpen(true);
      return;
    }
    setSecsLeft(totalSecs);
  };

  const confirmResetWithLog = async () => {
    const elapsedMin = Math.max(1, Math.round((totalSecs - secsLeft) / 60));
    if (!subjectId) {
      toast.error("请先选择一个科目！📚");
      return;
    }
    try {
      await addSession.mutateAsync({
        subjectId: BigInt(subjectId),
        duration: BigInt(elapsedMin),
        notes: notes.trim() || null,
      });
      toast.success(`已记录 ${elapsedMin} 分钟学习！🐾`);
    } catch {
      toast.error("记录失败，请重试");
      return;
    }
    setResetDialogOpen(false);
    setNotes("");
    setSecsLeft(totalSecs);
  };

  const confirmResetNoLog = () => {
    setResetDialogOpen(false);
    setSecsLeft(totalSecs);
  };

  const handleLogSession = async () => {
    if (!subjectId) {
      toast.error("请先选择一个科目！📚");
      return;
    }
    await addSession.mutateAsync({
      subjectId: BigInt(subjectId),
      duration: BigInt(25),
      notes: notes.trim() || null,
    });
    toast.success("学习已记录！🐾");
    setLogDialogOpen(false);
    setNotes("");
    const next = pomodoroCount;
    const nextMode: TimerMode = next % 4 === 0 ? "longBreak" : "shortBreak";
    handleModeChange(nextMode);
  };

  const handleSkipLog = () => {
    setLogDialogOpen(false);
    const next = pomodoroCount;
    const nextMode: TimerMode = next % 4 === 0 ? "longBreak" : "shortBreak";
    handleModeChange(nextMode);
  };

  const sessionLabel = `番茄钟 ${pomodoroCount + (mode === "work" ? 1 : 0)} / 4`;
  const cyclePos = (pomodoroCount % 4) + (mode === "work" ? 1 : 0);

  return (
    <div className="p-6 max-w-2xl mx-auto" data-ocid="pomodoro.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <h1 className="text-3xl font-extrabold text-foreground">番茄钟 🍅</h1>
        <p className="text-muted-foreground mt-1">
          保持专注，小学霸！一次完成一个番茄钟。
        </p>
      </motion.div>

      {/* Mode tabs */}
      <div className="flex gap-2 mb-6" data-ocid="pomodoro.tab">
        {(Object.keys(MODE_CONFIG) as TimerMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => handleModeChange(m)}
            data-ocid={`pomodoro.${m}.tab`}
            className={`flex-1 py-2 px-3 rounded-2xl text-sm font-bold transition-all ${
              mode === m
                ? "bg-primary text-primary-foreground shadow-cat-pink"
                : "bg-card border border-border text-muted-foreground hover:bg-sidebar-accent"
            }`}
          >
            {MODE_CONFIG[m].emoji}{" "}
            {m === "work"
              ? "专注"
              : m === "shortBreak"
                ? "短休息"
                : "长休息"}
          </button>
        ))}
      </div>

      {/* Subject picker */}
      <div className="mb-6 bg-card rounded-3xl border border-border p-4">
        <Label className="text-sm font-bold text-foreground mb-2 block">
          📚 本次学习的科目
        </Label>
        <Select value={subjectId} onValueChange={setSubjectId}>
          <SelectTrigger
            className="rounded-2xl"
            data-ocid="pomodoro.subject.select"
          >
            <SelectValue placeholder="选择科目（可选）" />
          </SelectTrigger>
          <SelectContent>
            {subjects.map((s) => (
              <SelectItem key={String(s.id)} value={String(s.id)}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Timer */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-3xl border border-border p-8 flex flex-col items-center mb-6"
      >
        {/* Cat ASCII mood */}
        <AnimatePresence mode="wait">
          <motion.p
            key={mode}
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="text-4xl mb-4 select-none font-mono"
            style={{ color: config.color }}
          >
            {CAT_MOODS[mode]}
          </motion.p>
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.p
            key={`${mode}label`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-sm font-bold mb-4"
            style={{ color: config.color }}
          >
            {config.label}
          </motion.p>
        </AnimatePresence>

        {/* Circular progress */}
        <div className="relative w-64 h-64 mb-4">
          <svg
            className="w-full h-full -rotate-90"
            viewBox="0 0 240 240"
            role="img"
            aria-label={`Timer: ${formatTime(secsLeft)} remaining`}
          >
            <circle
              cx="120"
              cy="120"
              r="110"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              className="text-border"
            />
            <motion.circle
              cx="120"
              cy="120"
              r="110"
              fill="none"
              stroke={config.color}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              animate={{ strokeDashoffset: strokeDash }}
              transition={{ duration: 0.5, ease: "linear" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-5xl font-extrabold text-foreground tabular-nums">
              {formatTime(secsLeft)}
            </span>
            <span className="text-xs text-muted-foreground mt-1 font-semibold">
              {sessionLabel}
            </span>
          </div>
        </div>

        {/* Pomodoro dots */}
        <div className="flex gap-2 mb-6">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="w-3 h-3 rounded-full transition-all"
              style={{
                backgroundColor:
                  n <= (cyclePos > 4 ? 4 : cyclePos) ? config.color : undefined,
                border: `2px solid ${config.color}`,
                opacity: n <= (cyclePos > 4 ? 4 : cyclePos) ? 1 : 0.3,
              }}
            />
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={handleReset}
            className="rounded-2xl w-12 h-12"
            data-ocid="pomodoro.reset.button"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
          <Button
            onClick={() => setRunning((r) => !r)}
            className="rounded-2xl w-36 h-12 font-bold text-base shadow-cat-pink"
            style={{ backgroundColor: config.color, color: "#fff" }}
            data-ocid="pomodoro.start.button"
          >
            {running ? (
              <>
                <Pause className="w-5 h-5 mr-2" />
                暂停
              </>
            ) : (
              <>
                <Play className="w-5 h-5 mr-2" />
                开始
              </>
            )}
          </Button>
        </div>
      </motion.div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-card rounded-2xl border border-border p-4 text-center">
          <p
            className="text-2xl font-extrabold"
            style={{ color: MODE_CONFIG.work.color }}
          >
            {pomodoroCount}
          </p>
          <p className="text-xs text-muted-foreground font-semibold">已完成</p>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4 text-center">
          <p
            className="text-2xl font-extrabold"
            style={{ color: MODE_CONFIG.shortBreak.color }}
          >
            {pomodoroCount * 25}
          </p>
          <p className="text-xs text-muted-foreground font-semibold">分钟</p>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4 text-center">
          <p
            className="text-2xl font-extrabold"
            style={{ color: MODE_CONFIG.longBreak.color }}
          >
            {Math.floor(pomodoroCount / 4)}
          </p>
          <p className="text-xs text-muted-foreground font-semibold">长休息</p>
        </div>
      </div>

      {/* Log session dialog */}
      <Dialog open={logDialogOpen} onOpenChange={setLogDialogOpen}>
        <DialogContent className="rounded-3xl" data-ocid="pomodoro.log.dialog">
          <DialogHeader>
            <DialogTitle>🎉 完成啦！</DialogTitle>
            <DialogDescription>
              太棒了！要把这次 25 分钟的专注时段记录下来吗？
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-sm font-bold mb-1 block">科目</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger
                  className="rounded-2xl"
                  data-ocid="pomodoro.log.subject.select"
                >
                  <SelectValue placeholder="选择科目" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={String(s.id)} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-bold mb-1 block">
                备注（可选）
              </Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="这次学了什么？📝"
                className="rounded-2xl"
                data-ocid="pomodoro.log.notes.textarea"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={handleSkipLog}
              className="rounded-2xl"
              data-ocid="pomodoro.log.skip.button"
            >
              跳过
            </Button>
            <Button
              onClick={handleLogSession}
              disabled={!subjectId || addSession.isPending}
              className="rounded-2xl bg-primary text-primary-foreground"
              data-ocid="pomodoro.log.submit.button"
            >
              {addSession.isPending ? "记录中..." : "记录学习 🐾"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset confirm dialog (partial session) */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent
          className="rounded-3xl"
          data-ocid="pomodoro.reset.dialog"
        >
          <DialogHeader>
            <DialogTitle>要复位计时器吗？</DialogTitle>
            <DialogDescription>
              本次专注尚未完成（还剩 {formatTime(secsLeft)}
              ）。是否将已经进行的
              {Math.max(1, Math.round((totalSecs - secsLeft) / 60))}
              分钟计入学习总时长？
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-sm font-bold mb-1 block">科目</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger
                  className="rounded-2xl"
                  data-ocid="pomodoro.reset.subject.select"
                >
                  <SelectValue placeholder="选择科目" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={String(s.id)} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={confirmResetNoLog}
              className="rounded-2xl"
              data-ocid="pomodoro.reset.skip.button"
            >
              只复位，不记录
            </Button>
            <Button
              onClick={confirmResetWithLog}
              disabled={!subjectId || addSession.isPending}
              className="rounded-2xl bg-primary text-primary-foreground"
              data-ocid="pomodoro.reset.submit.button"
            >
              {addSession.isPending ? "记录中..." : "记录并复位 🐾"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
