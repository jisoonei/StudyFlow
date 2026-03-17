import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Bell, BellOff, Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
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
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 0,
};

function getCurrentDayName(): Day {
  const idx = new Date().getDay();
  return (DAYS.find((d) => DAY_INDEX[d] === idx) ?? "Mon") as Day;
}

function getCurrentTime(): string {
  const now = new Date();
  return `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
}

export default function RemindersPage() {
  const [reminders, setReminders] = useState<Reminder[]>(loadReminders);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("09:00");
  const [days, setDays] = useState<Day[]>(["Mon", "Tue", "Wed", "Thu", "Fri"]);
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
          description: r.message || "Time for your scheduled reminder!",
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
      toast.error("Please enter a title! 🐾");
      return;
    }
    if (days.length === 0) {
      toast.error("Select at least one day! 📅");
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
    setDays(["Mon", "Tue", "Wed", "Thu", "Fri"]);
    setMessage("");
    toast.success("Reminder set! 🔔");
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
    toast.success("Reminder removed 🗑️");
  };

  return (
    <div className="p-6 max-w-2xl mx-auto" data-ocid="reminders.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <h1 className="text-3xl font-extrabold text-foreground">
          Reminders 🔔
        </h1>
        <p className="text-muted-foreground mt-1">
          Let your study cat nudge you at the right time!
        </p>
      </motion.div>

      {/* Add reminder form */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.05 }}
        className="bg-card rounded-3xl border border-border p-5 mb-6 space-y-4"
      >
        <p className="font-bold text-foreground">✨ New Reminder</p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs font-bold text-muted-foreground mb-1 block">
              Title
            </Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Daily math review"
              className="rounded-2xl"
              data-ocid="reminders.title.input"
            />
          </div>
          <div>
            <Label className="text-xs font-bold text-muted-foreground mb-1 block">
              Time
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
            Days
          </Label>
          <div className="flex gap-2 flex-wrap">
            {DAYS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => toggleDay(d)}
                data-ocid={`reminders.day.${d.toLowerCase()}.toggle`}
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
            Message (optional)
          </Label>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Optional note to yourself... 🐱"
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
          <Plus className="w-4 h-4 mr-2" /> Set Reminder
        </Button>
      </motion.div>

      {/* Reminders list */}
      <div className="space-y-3">
        <p className="font-bold text-foreground text-sm">
          {reminders.length > 0 ? `Your Reminders (${reminders.length})` : ""}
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
              <p className="font-bold text-foreground">No reminders yet!</p>
              <p className="text-sm text-muted-foreground mt-1">
                Your cat is napping... set a reminder to wake them up! 🌸
              </p>
            </motion.div>
          )}

          {reminders.map((r, i) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ delay: i * 0.05 }}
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
