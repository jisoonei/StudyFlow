import { useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  getCurrentDayName,
  getCurrentTime,
  loadReminders,
} from "../lib/reminders";

/**
 * 全局提醒监听器：挂载在 App 层，保证用户在任何页面
 * 到了设定时间都能收到提醒（此前逻辑只在「提醒」页内生效）。
 */
export default function ReminderWatcher() {
  const firedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const check = () => {
      const now = getCurrentTime();
      const today = getCurrentDayName();
      for (const r of loadReminders()) {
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
  }, []);

  return null;
}
