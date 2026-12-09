import { Clock } from "lucide-react";
import { useState } from "react";
import { normalizeReminderTime } from "../lib/reminders";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ReminderTimePicker({ value, onConfirm }: {
  value: string;
  onConfirm: (time: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const normalized = normalizeReminderTime(draft);
  const valid = normalized !== null;
  const [hour, minute] = (normalized ?? value).split(":");

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (next) setDraft(value);
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        <Button id="reminder-time" type="button" variant="outline" className="w-full justify-start gap-2 rounded-2xl tabular-nums sf-a1-inner" style={{backgroundColor:"var(--sf-a1-inner)"}} data-ocid="reminders.time.input">
          <Clock size={16} />{value}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%_-_2rem)] max-w-sm sm:max-w-sm max-h-[90dvh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>选择提醒时间</DialogTitle>
          <DialogDescription>输入 24 小时时间，或分别选择小时和分钟。</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation(); // Portal form events also bubble through React's parent form.
          if (!valid) return;
          onConfirm(hour.padStart(2, "0") + ":" + minute);
          setOpen(false);
        }}>
          <Label htmlFor="reminder-clock">时间（HH:mm）</Label>
          <Input id="reminder-clock" autoComplete="off" value={draft} onChange={e => setDraft(e.target.value)} aria-invalid={!valid} aria-describedby={valid ? undefined : "reminder-clock-error"} className="text-lg tabular-nums" />
          {!valid && <p id="reminder-clock-error" className="text-sm text-muted-foreground">请输入 00:00 至 23:59，例如 08:05。</p>}
          <div className="grid grid-cols-2 gap-3">
            {(["小时", "分钟"] as const).map((label, i) => (
              <div key={label} className="grid gap-1 text-sm">
                <Label htmlFor={`reminder-unit-${i}`}>{label}</Label>
                <select id={`reminder-unit-${i}`} className="rounded-xl border border-input sf-a1-inner p-2 tabular-nums" value={i === 0 ? hour.padStart(2, "0") : minute}
                  onChange={e => setDraft(i === 0 ? e.target.value + ":" + minute : hour.padStart(2, "0") + ":" + e.target.value)}>
                  {Array.from({length: i === 0 ? 24 : 60}, (_, n) => String(n).padStart(2, "0")).map(n => <option key={n}>{n}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>取消</Button>
            <Button type="submit" disabled={!valid}>确认时间</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
