import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Bell, BellOff, Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const DAYS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"] as const;
type Day = (typeof DAYS)[number];

interface Reminder {
  id: string;
  title: string;
  time: string; // HH:MM
  days: Day[];
  message: string;
  enabled: boolean;
}

const STORAGE_KEY = "studyneko_reminders";

function loadReminders(): Reminder[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveReminders(reminders: Reminder[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
}

const DAY_INDEX: Record<Day, number> = {
  周一: 1,
  周二: 2,
  周三: 3,
  周四: 4,
  周五: 5,
  周六: 6,
  周日: 0,
};

function getCurrentDayName(): Day {
  const idx = new Date().getDay();
  return (DAYS.find((d) => DAY_INDEX[d] === idx) ?? "周一") as Day;
}

function getCurrentTime(): string {
  const now = new Date();
  return `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
}

export default function RemindersPage() {
  const [reminders, setReminders] = useState<Reminder[]>(loadReminders);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("09:00");
  const [days, setDays] = useState<Day[]>(["周一", "周二", "周三", "周四", "周五"]);
  const [message, setMessage] = useState("");
  const firedRef = useRef<Set<string>>(new Set());

  const persist = (next: Reminder[]) => {
    setReminders(next);
    saveReminders(next);
  };

  // Check reminders every minute
  useEffect(() => {
    const check = () => {
      const now = getCurrentTime();
      const today = getCurrentDayName();
      for (const r of reminders) {
        if (!r.enabled) continue;
        if (r.time !== now) continue;
        if (!r.days.includes(today)) continue;
        const key = `${r.id}-${now}`;
        if (firedRef.current.has(key)) continue;
        firedRef.current.add(key);
        toast(`🔔 ${r.title}`, {
          description: r.message || "你安排的提醒时间到啦！",
          duration: 8000,
        });
      }
    };
    check();
    const interval = setInterval(check, 60_000);
    return () => clearInterval(interval);
  }, [reminders]);

  const addReminder = () => {
    if (!title.trim()) {
      toast.error("请输入标题！🐾");
      return;
    }
    if (days.length === 0) {
      toast.error("请至少选择一天！📅");
      return;
    }
    const r: Reminder = {
      id: Date.now().toString(),
      title: title.trim(),
      time,
      days,
      message: message.trim(),
      enabled: true,
    };
    persist([...reminders, r]);
    setTitle("");
    setTime("09:00");
    setDays(["周一", "周二", "周三", "周四", "周五"]);
    setMessage("");
    toast.success("提醒已设置！🔔");
  };

  const toggleDay = (d: Day) => {
    setDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    );
  };

  const toggleReminder = (id: string) => {
    persist(
      reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    );
  };

  const deleteReminder = (id: string) => {
    persist(reminders.filter((r) => r.id !== id));
    toast.success("提醒已删除 🗑️");
  };

  return (
    <div className="p-6 max-w-2xl mx-auto" data-ocid="reminders.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <h1 className="text-3xl font-extrabold text-foreground">
          提醒 🔔
        </h1>
        <p className="text-muted-foreground mt-1">
          让学习小猫在合适的时间轻轻提醒你！
        </p>
      </motion.div>

      {/* Add reminder form */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.05 }}
        className="bg-card rounded-3xl border border-border p-5 mb-6 space-y-4"
      >
        <p className="font-bold text-foreground">✨ 新建提醒</p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs font-bold text-muted-foreground mb-1 block">
              标题
            </Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：每日数学复习"
              className="rounded-2xl"
              data-ocid="reminders.title.input"
            />
          </div>
          <div>
            <Label className="text-xs font-bold text-muted-foreground mb-1 block">
              时间
            </Label>
            <Input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-2xl"
              data-ocid="reminders.time.input"
            />
          </div>
        </div>

        <div>
          <Label className="text-xs font-bold text-muted-foreground mb-2 block">
            星期
          </Label>
          <div className="flex gap-2 flex-wrap">
            {DAYS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => toggleDay(d)}
                data-ocid={`reminders.day.${d}.toggle`}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  days.includes(d)
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-sidebar-accent"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="text-xs font-bold text-muted-foreground mb-1 block">
            留言（可选）
          </Label>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="给自己留句话... 🐱"
            className="rounded-2xl resize-none"
            rows={2}
            data-ocid="reminders.message.textarea"
          />
        </div>

        <Button
          onClick={addReminder}
          className="rounded-2xl w-full font-bold shadow-cat-pink"
          data-ocid="reminders.add.button"
        >
          <Plus className="w-4 h-4 mr-2" /> 设置提醒
        </Button>
      </motion.div>

      {/* Reminders list */}
      <div className="space-y-3">
        <p className="font-bold text-foreground text-sm">
          {reminders.length > 0 ? `我的提醒（${reminders.length}）` : ""}
        </p>

        <AnimatePresence>
          {reminders.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="bg-card rounded-3xl border border-border p-10 text-center"
              data-ocid="reminders.empty_state"
            >
              <p className="text-5xl mb-3">😺</p>
              <p className="font-bold text-foreground">还没有提醒！</p>
              <p className="text-sm text-muted-foreground mt-1">
                你的小猫在打盹... 设置一个提醒叫醒它吧！🌸
              </p>
            </motion.div>
          )}

          {reminders.map((r, i) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
              whileHover={{ y: -3, scale: 1.015, boxShadow: "0 12px 32px -12px rgba(244,114,182,0.55)" }}
              data-ocid={`reminders.item.${i + 1}`}
              className={`bg-card rounded-2xl border p-4 flex items-start gap-3 transition-opacity ${
                r.enabled ? "border-border" : "border-border opacity-50"
              }`}
            >
              <div className="pt-0.5">
                {r.enabled ? (
                  <Bell className="w-5 h-5 text-primary" />
                ) : (
                  <BellOff className="w-5 h-5 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-foreground text-sm truncate">
                  {r.title}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  🕐 {r.time} &nbsp;·&nbsp; {r.days.join(", ")}
                </p>
                {r.message && (
                  <p className="text-xs text-muted-foreground mt-1 italic">
                    {r.message}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Switch
                  checked={r.enabled}
                  onCheckedChange={() => toggleReminder(r.id)}
                  data-ocid={`reminders.toggle.${i + 1}`}
                />
                <button
                  type="button"
                  onClick={() => deleteReminder(r.id)}
                  data-ocid={`reminders.delete_button.${i + 1}`}
                  className="p-1.5 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}