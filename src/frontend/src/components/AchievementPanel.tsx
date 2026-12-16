import { useEffect, useMemo, useRef, useState } from "react";
import { Award, CalendarDays, ChevronRight, Clock3, ListChecks, LockKeyhole, Trophy } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { useAuth } from "../hooks/useAuth";
import { useCompactDialogViewport } from "../hooks/useCompactDialogViewport";
import { achievementProgressLabel, advanceAchievementFeedback, buildAchievements, selectAchievementHighlights, type Achievement, type AchievementStats } from "../lib/dashboardAnalytics";
import "./achievements.css";

const categories = [
  { kind: "streak", label: "连续学习", Icon: Trophy },
  { kind: "days", label: "累计学习", Icon: Award },
  { kind: "minutes", label: "学习时长", Icon: Clock3 },
  { kind: "tasks", label: "任务完成", Icon: ListChecks },
] as const;
const filters = [{ id: "all", label: "全部" }, { id: "done", label: "已达成" }, { id: "active", label: "进行中" }, { id: "locked", label: "未解锁" }] as const;
type Filter = typeof filters[number]["id"];

function AchievementRow({ item }: { item: Achievement }) {
  const Icon = categories.find((c) => c.kind === item.kind)?.Icon ?? Award;
  return (
    <div className="sf-achievement-row" data-kind={item.kind} data-achieved={item.achieved}>
      <span className="sf-achievement-icon"><Icon size={22} aria-hidden="true" /></span>
      <div className="sf-achievement-info">
        <strong>{item.name}</strong>
        <p>{item.description}</p>
        <div className="sf-track" role="progressbar" aria-label={item.description} aria-valuemin={0} aria-valuemax={item.target} aria-valuenow={item.current} aria-valuetext={achievementProgressLabel(item)}>
          <i style={{width: `${item.progress * 100}%`}} />
        </div>
      </div>
      <span className="sf-achievement-value">{item.achieved ? "已达成" : achievementProgressLabel(item)}</span>
    </div>
  );
}

export default function AchievementPanel({ stats }: { stats: AchievementStats }) {
  const items = useMemo(() => buildAchievements(stats), [stats]);
  const highlights = selectAchievementHighlights(items);
  const achieved = items.filter((m) => m.achieved);
  const { username } = useAuth();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const viewport = useCompactDialogViewport(open);
  const memory = useRef<{key: string; seen: string[] | null}>({key: "", seen: null});
  const achievedKey = achieved.map((m) => m.id).join(",");
  useEffect(() => {
    if (!username) return;
    const key = `studyflow:achievement-feedback:v1:${username}`;
    if (memory.current.key !== key) {
      let seen: string[] | null = null;
      try {
        const saved = sessionStorage.getItem(key);
        const parsed: unknown = saved === null ? null : JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((id) => typeof id === "string")) seen = parsed;
      } catch { /* No persistent unlock data; feedback may be unavailable. */ }
      memory.current = {key, seen};
    }
    const observed = achievedKey ? achievedKey.split(",") : [];
    const next = advanceAchievementFeedback(observed, memory.current.seen);
    memory.current.seen = next.seen;
    try { sessionStorage.setItem(key, JSON.stringify(next.seen)); } catch { /* optional feedback only */ }
    if (next.newlyAchieved.length) {
      const names = buildAchievements(stats).filter((m) => next.newlyAchieved.includes(m.id)).map((m) => m.name);
      toast.success(names.length === 1 ? `达成成就：${names[0]}` : `新达成 ${names.length} 项成就！`, { description: names.length > 1 ? names.join(" · ") : "每一步学习都值得记录。" });
    }
  }, [username, achievedKey, stats]);
  const visible = items.filter((m) => filter === "all" || (filter === "done" ? m.achieved : filter === "active" ? !m.achieved && m.current > 0 : !m.achieved && m.current === 0));
  return (
    <section className="sf-card sf-awards sf-achievements">
      <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (value) setFilter("all"); }}>
        <div className="sf-heading">
          <h2>成长里程碑</h2>
          <DialogTrigger asChild>
            <button type="button" className="sf-achievement-link">全部成就 <ChevronRight size={16} aria-hidden="true" /></button>
          </DialogTrigger>
        </div>
        {highlights.map((m) => <AchievementRow key={m.id} item={m} />)}
        <DialogContent className="sf-compact-dialog sf-achievement-dialog" style={viewport}>
          <DialogHeader>
            <DialogTitle>成长成就</DialogTitle>
            <DialogDescription>每一次学习，都是成长的一部分。</DialogDescription>
          </DialogHeader>
          <div className="sf-achievement-dialog-body">
            <div className="sf-achievement-overview">
              <span className="sf-achievement-icon"><Trophy size={24} /></span>
              <div><strong>{achieved.length} / {items.length}</strong><span>项成就已达成</span></div>
              <div className="sf-track" role="progressbar" aria-label="成就完成比例" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={achieved.length}><i style={{width: `${achieved.length / items.length * 100}%`}} /></div>
            </div>
            <div className="sf-achievement-filters" aria-label="筛选成就">
              {filters.map((f) => <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>)}
            </div>
            <div className="sf-achievement-list">
              {!visible.length && <div className="sf-achievement-empty"><LockKeyhole size={24} /><p>这个分类暂时没有成就。</p></div>}
              {categories.map(({kind, label, Icon}) => {
                const rows = visible.filter((m) => m.kind === kind);
                return rows.length ? <section key={kind} className="sf-achievement-group"><h3><Icon size={16} /> {label}</h3>{rows.map((m) => <AchievementRow key={m.id} item={m} />)}</section> : null;
              })}
            </div>
            <p className="sf-achievement-note"><CalendarDays size={14} /> 根据当前有效学习记录及现存已完成任务实时计算；修改或删除记录可能改变达成状态。永久解锁待后端支持。</p>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
