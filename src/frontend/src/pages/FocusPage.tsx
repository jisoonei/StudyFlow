import { SyncStatus } from "../components/OrganizerSync";
import { startExclusive, checkpoint, snapshot, storeTimer, watchTimer, type FocusTimer } from "../lib/timerRecovery";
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
import { claimTimer, elapsedOf, formatClock, releaseTimer, restoreTimerIfIdle } from "../lib/timer";
import { getActiveAccount } from "../lib/account";
import {
  daysLeft,
  loadCountdowns,
  saveCountdowns,
  type ExamCountdown,
} from "../lib/countdowns";
import {
  BookOpen,
  Bell,
  Sprout,
  CalendarDays,
  FileCheck,
  Pause,
  PenLine,
  Play,
  Plus,
  Minus,
  Square,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useGetSubjects, useAddSubject, useAddSession } from "../hooks/useQueries";
import "./focus.css";
import { DayPicker } from "react-day-picker";
import { zhCN } from "date-fns/locale";
import { useCompactDialogViewport } from "../hooks/useCompactDialogViewport";
import type { ReminderDraftRequest, ReminderLink } from "../lib/reminders";
import "./reminders.css";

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

const DURATION_PRESETS = [25, 45, 60];
const MAX_DURATION = 180;
const clampDuration = (value: number) => Math.max(1, Math.min(MAX_DURATION, Math.round(value)));

// 同一账号只允许一个保存中的专注记录，避免重复提交与互相覆盖。
const savingFocus = new Set<string>();

function focusFor(account: string | null): FocusTimer | null {
  const saved = snapshot(account);
  return saved?.kind === "focus" ? saved.timer : null;
}

function currentFocus(): FocusTimer | null {
  return focusFor(getActiveAccount());
}

function saveFocusFor(account: string | null, timer: FocusTimer | null) {
  storeTimer(account, timer ? { kind: "focus", timer } : null);
  // 写入后由快照本身持有互斥，释放同步启动时的临时占用。
  releaseTimer("focus", account);
}

function saveFocus(timer: FocusTimer | null) {
  saveFocusFor(getActiveAccount(), timer);
}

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
  owner: string | null;
  mode: FocusMode;
  description: string;
  minutes: number;
  seconds: number;
  clientId: string;
}

export default function FocusPage({onSchedule,reminderLaunch}:{onSchedule:(r:ReminderDraftRequest)=>void;reminderLaunch:Exclude<ReminderLink,{kind:"task"}>|null}) {
  const addSession = useAddSession();
  const {data: subjects, isError: subjectError} = useGetSubjects();
  const addSubject = useAddSubject();
  const [subject, pick] = useState("");
  const [draftSubject, editSubject] = useState<string | null>(null);
  async function createSubject() {
    const name = draftSubject?.trim();
    if (!name || addSubject.isPending) return;
    const owner = getActiveAccount();
    try {
      const existing = subjects?.find(s => s.name === name);
      const id = existing?.id ?? await addSubject.mutateAsync({name,color:"#9374cf",dailyGoal:null});
      if (owner === getActiveAccount()) {
        pick(String(id));
        editSubject(null);
      }
    } catch { toast.error("科目创建失败，请重试"); }
  }

  const [mode, setMode] = useState<FocusMode>("free");
  const [description, setDescription] = useState("");
  const [targetMin, setTargetMin] = useState<number | null>(null); // preserve existing unlimited default
  const [lastDuration, setLastDuration] = useState(25);
  const [customOpen, setCustomOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState("25");
  const chooseDuration = (value: number) => {
    const next = clampDuration(value);
    setLastDuration(next);
    setTargetMin(next);
  };

  const [timer, setTimer] = useState<FocusTimer | null>(() => currentFocus());
  useEffect(() => watchTimer(() => setTimer(currentFocus())), []);
  const [, forceTick] = useState(0);
  const [askRecord, setAskRecord] = useState<AskRecord | null>(null);

  // 倒数日
  const [countdowns, setCountdowns] = useState<ExamCountdown[]>(loadCountdowns);
  const [cdOpen, setCdOpen] = useState(false);
  const [cdName, setCdName] = useState("");
  const [cdDate, setCdDate] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [allExams, setAllExams] = useState(false);
  const examViewport = useCompactDialogViewport(cdOpen);
  useEffect(()=>{if(!reminderLaunch||currentFocus()||askRecord)return;if(reminderLaunch.kind==="focus"){setMode(reminderLaunch.mode);setTargetMin(reminderLaunch.minutes);if(reminderLaunch.minutes!==null)setLastDuration(reminderLaunch.minutes);setDescription(reminderLaunch.description);}else setAllExams(true);},[reminderLaunch]);
  useEffect(()=>{if(reminderLaunch?.kind==="exam"&&allExams){const id=requestAnimationFrame(()=>document.getElementById("sf-reminder-exam-"+reminderLaunch.examId)?.scrollIntoView({block:"nearest"}));return ()=>cancelAnimationFrame(id);}},[reminderLaunch,allExams]);

  useEffect(()=>{
    const refresh=()=>setCountdowns(loadCountdowns());
    window.addEventListener("studyflow:organizer-change",refresh);
    window.addEventListener("storage",refresh);
    return ()=>{window.removeEventListener("studyflow:organizer-change",refresh);window.removeEventListener("storage",refresh);};
  },[]);
  const persistCountdowns = (list: ExamCountdown[]) => {
    try {
      saveCountdowns(list);
      setCountdowns(list);
      return true;
    } catch { toast.error("未能保存倒数日，请检查浏览器存储权限"); return false; }
  };

  const sortedCountdowns = useMemo(
    () => [...countdowns].sort((a, b) => {
      const ap = daysLeft(a.date) < 0, bp = daysLeft(b.date) < 0;
      return Number(ap) - Number(bp) || (ap ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
    }),
    [countdowns],
  );

  // 每秒刷新 + 倒计时到点自动结束
  useEffect(() => {
    if (!timer || timer.resumedAt === null) return;
    const iv = setInterval(() => {
      forceTick((n) => n + 1);
      const f = currentFocus();
      if (
        f && f.resumedAt !== null &&
        f.targetSec !== null &&
        elapsedOf(f.accumulatedSec, f.resumedAt) >= f.targetSec
      ) {
        finishFocus(true);
      }
    }, 1000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer]);

  const startFocus = () => startExclusive(() => {
    if (currentFocus()) return false;
    if (!claimTimer("focus")) {
      toast.error("已有进行中的计时，请先结束它");
      return false;
    }
    saveFocus({
      mode,
      clientId: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
      description: description.trim(),
      subjectId: subjects?.find(s=>String(s.id)===subject)?.id ?? null,
      targetSec: targetMin ? targetMin * 60 : null,
      accumulatedSec: 0,
      resumedAt: Date.now(),
    });
    setTimer(currentFocus());
    return true;
  });

  const pauseFocus = () => {
    const f = currentFocus();
    if (!f || f.clientId !== timer?.clientId || f.resumedAt === null) return;
    saveFocus({
      ...f,
      accumulatedSec: elapsedOf(f.accumulatedSec, f.resumedAt),
      resumedAt: null,
    });
    setTimer(currentFocus());
  };

  const resumeFocus = () => {
    const f = currentFocus();
    if (!f || f.clientId !== timer?.clientId || f.resumedAt !== null) return;
    saveFocus({ ...f, resumedAt: Date.now() });
    setTimer(currentFocus());
  };

  const recordFocus = async (
    owner: string | null,
    recMode: FocusMode,
    recDescription: string,
    minutes: number,
    seconds: number,
    clientId: string,
  ) => {
    const ownerKey = owner ?? "";
    if (savingFocus.has(ownerKey)) return;
    const current = focusFor(owner);
    if (!current || current.clientId !== clientId) return;
    const subjectId = current.subjectId ?? null;
    savingFocus.add(ownerKey);
    const clear = checkpoint(owner, {
      kind: "focus",
      timer: { subjectId, mode: recMode, description: recDescription, targetSec: null,
        accumulatedSec: seconds, resumedAt: null, clientId },
    });
    const cfg = MODE_CONFIG[recMode];
    const notes = recDescription.trim()
      ? `${cfg.label}：${recDescription.trim()}`
      : cfg.label;
    // 只恢复到发起账号；先重新占用全局互斥，已有新计时时不覆盖、不双计时。
    const restore = () =>
      restoreTimerIfIdle(
        "focus",
        owner,
        () => focusFor(owner) !== null,
        () => {
          saveFocusFor(owner, {
            subjectId,
            mode: recMode,
            description: recDescription,
            targetSec: null,
            accumulatedSec: seconds,
            resumedAt: null,
            clientId,
          });
          if (getActiveAccount() === owner) setTimer(focusFor(owner));
        },
      );
    try {
      if (getActiveAccount() !== owner) {
        clear();
        restore();
        return;
      }
      await addSession.mutateAsync({
        subjectId,
        duration: minutes,
        notes,
        clientId,
      });
      if (getActiveAccount() === owner) {
        toast.success(`已记录 ${minutes} 分钟专注`);
      }
    } catch {
      clear();
      const restored = restore();
      if (getActiveAccount() === owner) {
        toast.error(
          restored
            ? "记录失败，已保留本次时长，可点「结束」重试"
            : "记录失败，已开始新的计时，本次时长未保留",
        );
      }
    } finally {
      clear();
      savingFocus.delete(ownerKey);
    }
  };

  const finishFocus = (auto = false) => {
    const owner = getActiveAccount();
    if (savingFocus.has(owner ?? "")) {
      // 上一条记录仍在保存：保留当前计时，避免清空后被失败恢复覆盖或丢失
      if (!auto) toast("正在保存上一条记录，请稍后再结束");
      return;
    }
    const f = currentFocus();
    if (!f || f.clientId !== timer?.clientId) return;
    const elapsed = elapsedOf(f.accumulatedSec, f.resumedAt);
    const seconds = Math.max(1, Math.min(elapsed, f.targetSec ?? elapsed));
    const clientId = f.clientId;
    setTimer(null);
    if (auto) playChime();
    if (seconds < 60) {
      saveFocus(null);
      if (getActiveAccount() === owner) toast("时间过短，本次不予记录");
      return;
    }
    const minutes = Math.max(1, Math.round(seconds / 60));
    if (seconds < 300) {
      saveFocus({ ...f, accumulatedSec: seconds, resumedAt: null });
      setAskRecord({
        owner,
        mode: f.mode,
        description: f.description,
        minutes,
        seconds,
        clientId,
      });
      return;
    }
    void recordFocus(owner, f.mode, f.description, minutes, seconds, clientId);
  };

  const handleAddCountdown = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cdName.trim() || !cdDate) {
      toast.error("请填写事件名称和日期");
      return;
    }
    if (!persistCountdowns([
      ...loadCountdowns(),
      { id: globalThis.crypto?.randomUUID?.() ?? Date.now().toString(), name: cdName.trim(), date: cdDate },
    ])) return;
    toast.success("已添加倒数日");
    setCdName("");
    setCdDate("");
    setCalendarOpen(false);
    setCdOpen(false);
  };

  const removeCountdown = (id: string) => {
    persistCountdowns(loadCountdowns().filter((c) => c.id !== id));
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
    <div className="sf-page-container sf-focus-page w-full max-md:p-6 flex flex-1 flex-col" data-ocid="focus.page">
      <h1 className="sr-only">开始专注</h1>

      {/* 倒数日 */}
      {!timer && <section className="sf-focus-exams">
        <div className="sf-focus-exam-header">
          <h2><CalendarDays size={19} /> 倒数日</h2><SyncStatus/>
          <Dialog open={cdOpen} onOpenChange={(open) => { setCdOpen(open); if (!open) setCalendarOpen(false); }}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                className="sf-focus-secondary sf-focus-add-exam"
                data-ocid="focus.add_countdown_button"
              >
                <Plus size={18} /> 添加倒数日
              </Button>
            </DialogTrigger>
            <DialogContent className="sf-compact-dialog sf-exam-dialog rounded-3xl" style={examViewport} onOpenAutoFocus={(e) => { if (window.matchMedia("(max-width: 767px)").matches) e.preventDefault(); }}>
              <DialogHeader>
                <DialogTitle className="font-extrabold">
                  添加倒数日
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddCountdown} className="sf-profile-form">
                <div className="sf-profile-fields">
                <div className="space-y-1.5">
                  <Label>事件名称</Label>
                  <Input
                    placeholder="例如：项目交付、旅行、考试"
                    value={cdName}
                    onChange={(e) => setCdName(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>目标日期</Label>
                  <button type="button" className="sf-exam-date-trigger" aria-expanded={calendarOpen} onClick={() => setCalendarOpen((v) => !v)}>
                    <CalendarDays size={18} /> {cdDate || "选择目标日期"}
                  </button>
                  {calendarOpen && <DayPicker
                    className="sf-exam-calendar"
                    mode="single"
                    locale={zhCN}
                    weekStartsOn={1}
                    captionLayout="dropdown"
                    startMonth={new Date(new Date().getFullYear() - 10, 0)}
                    endMonth={new Date(new Date().getFullYear() + 10, 11)}
                    defaultMonth={cdDate ? new Date(cdDate + "T00:00:00") : new Date()}
                    selected={cdDate ? new Date(cdDate + "T00:00:00") : undefined}
                    onSelect={(day) => {
                      if (!day) return;
                      setCdDate(`${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`);
                      setCalendarOpen(false);
                    }}
                  />}
                </div>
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
          <div className="sf-focus-exam-list">
            {(allExams ? sortedCountdowns : sortedCountdowns.slice(0, 3)).map((cd) => {
              const d = daysLeft(cd.date);
              return (
                <div key={cd.id} className="sf-focus-exam" data-past={d < 0} id={"sf-reminder-exam-"+cd.id} data-reminder-target={reminderLaunch?.kind==="exam"&&reminderLaunch.examId===cd.id}>
                  <div className="sf-focus-exam-icon"><CalendarDays size={22} /></div>
                  <div className="sf-focus-exam-name">
                    <strong>{cd.name}</strong><span>{cd.date}</span>
                  </div>
                  <div className="sf-focus-exam-days">
                    {d > 0 ? <><b>{d}</b><span>天</span></> : <strong>{d === 0 ? "今天" : "已结束"}</strong>}
                  </div>
                  <button type="button" onClick={() => removeCountdown(cd.id)} aria-label={`删除倒数日 ${cd.name}`} className="sf-focus-exam-remove"><X size={17} /></button>
                  {d>=0&&<button type="button" className="sf-reminder-origin-action sf-reminder-exam-action" onClick={()=>onSchedule({title:cd.name,link:{kind:"exam",examId:cd.id}})}><Bell size={15}/>设置提醒</button>}
                </div>
              );
            })}
          </div>
        )}
        {sortedCountdowns.length > 3 && <button type="button" className="sf-focus-exam-more" aria-expanded={allExams} onClick={() => setAllExams((v) => !v)}>{allExams ? "收起倒数日" : `查看全部 ${sortedCountdowns.length} 个倒数日`}</button>}
        {sortedCountdowns.length === 0 && <p className="sf-focus-exam-empty">添加重要日期，查看剩余天数。</p>}
      </section>}

      {timer ? (
        /* 进行中 */
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="my-auto mx-auto w-full max-w-md rounded-3xl border border-border sf-a1-card shadow-cat px-5 py-8 flex flex-col items-center"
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
            <div className="flex h-full w-full flex-col items-center justify-center rounded-full sf-a1-card">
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
        <div className="sf-focus-setup">
          <section className="sf-focus-clock-card" aria-label="专注计时设置">
            <div className="sf-tabs sf-focus-clock-tabs" aria-label="计时方式">
              <button type="button" aria-pressed={targetMin !== null} onClick={() => chooseDuration(lastDuration)}>倒计时</button>
              <button type="button" aria-pressed={targetMin === null} onClick={() => setTargetMin(null)}>正计时</button>
            </div>
            <div className="sf-focus-clock-row">
              <button type="button" className="sf-focus-adjust" aria-label="减少5分钟" disabled={targetMin === null || targetMin <= 1} onClick={() => chooseDuration((targetMin ?? lastDuration) - 5)}><Minus size={24} /></button>
              <div className="sf-focus-clock">
                <svg viewBox="0 0 240 240" aria-hidden="true">
                  <circle cx="120" cy="120" r="108" fill="none" stroke="#eee7f6" strokeWidth="10" />
                  <circle cx="120" cy="120" r="108" fill="none" stroke="#a78bdc" strokeWidth="10" strokeLinecap="round" transform="rotate(-90 120 120)" strokeDasharray={targetMin === null ? "678.584 678.584" : `${678.584 * Math.min(1, targetMin / 60)} 678.584`} />
                </svg>
                <div className="sf-focus-clock-value">
                  <strong>{targetMin === null ? "00:00" : formatClock(targetMin * 60)}</strong>
                  <span>{targetMin === null ? "不限时专注" : "计划专注时长"}</span>
                </div>
              </div>
              <button type="button" className="sf-focus-adjust" aria-label="增加5分钟" disabled={targetMin === null || targetMin >= MAX_DURATION} onClick={() => chooseDuration((targetMin ?? lastDuration) + 5)}><Plus size={24} /></button>
            </div>
            {targetMin !== null ? <div className="sf-focus-presets">
              {DURATION_PRESETS.map((m) => <button key={m} type="button" aria-pressed={targetMin === m} onClick={() => chooseDuration(m)}>{m} 分钟</button>)}
              <button type="button" onClick={() => { setCustomMinutes(String(targetMin)); setCustomOpen(true); }}>自定义</button>
            </div> : <p className="sf-focus-clock-note">正向计时，由你决定何时结束。</p>}
            <Dialog open={customOpen} onOpenChange={setCustomOpen}>
              <DialogContent className="rounded-3xl max-w-sm sf-a1-card">
                <DialogHeader><DialogTitle>自定义专注时长</DialogTitle></DialogHeader>
                <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const n = Number(customMinutes); if (!Number.isInteger(n) || n < 1 || n > MAX_DURATION) return; chooseDuration(n); setCustomOpen(false); }}>
                  <Label htmlFor="focus-custom-minutes">时长（1–180 分钟）</Label>
                  <Input id="focus-custom-minutes" type="number" min={1} max={MAX_DURATION} step={1} required value={customMinutes} onChange={(e) => setCustomMinutes(e.target.value)} />
                  <Button type="submit" className="w-full rounded-xl bg-primary text-foreground font-bold" disabled={!Number.isInteger(Number(customMinutes)) || Number(customMinutes) < 1 || Number(customMinutes) > MAX_DURATION}>确认时长</Button>
                </form>
              </DialogContent>
            </Dialog>
          </section>
          <section className="sf-focus-options">
            <h2>选择学习模式</h2>
            <div className="sf-focus-mode-grid" data-ocid="focus.mode">
              {(Object.keys(MODE_CONFIG) as FocusMode[]).map((m) => {
                const cfg = MODE_CONFIG[m];
                return <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} data-ocid={`focus.${m}.tab`} className="sf-focus-mode">
                  <div className="sf-focus-mode-icon">{cfg.icon}</div>
                  <strong>{cfg.label}</strong>
                  <span>{cfg.hint}</span>
                </button>;
              })}
            </div>
            <div className="sf-subject-pick">
              {draftSubject === null ? <>
                <label htmlFor="focus-subject">科目（选填）</label>
                <select id="focus-subject" value={subjects?.some(s=>String(s.id)===subject) ? subject : ""} onChange={e=>pick(e.target.value)}>
                  <option value="">不选科目</option>
                  {subjects?.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <button type="button" onClick={()=>editSubject("")}>＋ 新建科目</button>
              </> : <>
                <Input aria-label="科目名称" placeholder="科目名称" maxLength={20} disabled={addSubject.isPending}
                  value={draftSubject} onChange={e=>editSubject(e.target.value)}/>
                <button type="button" disabled={!draftSubject.trim() || addSubject.isPending} onClick={createSubject}>保存</button>
                <button type="button" disabled={addSubject.isPending} onClick={()=>editSubject(null)}>取消</button>
              </>}
              {subjectError && <span>科目读取失败，仍可不选科目开始。</span>}
            </div>
            <div className="sf-focus-description">
              <Label htmlFor="focus-description">专注描述（选填）</Label>
              <Input id="focus-description" placeholder="这次想完成什么？" value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-xl" data-ocid="focus.description.input" />
            </div>
            <Button disabled={draftSubject !== null} onClick={startFocus} className="sf-focus-start" data-ocid="focus.start_button"><Play size={20} /> 开始专注</Button>
            <button type="button" className="sf-reminder-origin-action" onClick={()=>onSchedule({title:description.trim()||MODE_CONFIG[mode].label,link:{kind:"focus",mode,minutes:targetMin,description}})}><Bell size={16}/>预约这次专注</button>
          </section>
        </div>
      )}

      {/* 1~5 分钟询问是否记录 */}
      <AlertDialog
        open={askRecord !== null}
        onOpenChange={(open) => {
          if (open) return;
          const current = currentFocus();
          if (askRecord && current?.clientId === askRecord.clientId && current.resumedAt === null) {
            saveFocus(null);
          }
          setAskRecord(null);
        }}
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
                    askRecord.owner,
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
