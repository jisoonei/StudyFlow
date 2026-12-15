/** F2-03: derived from current valid records, never a permanent unlock ledger. */
export type AchievementKind = "streak" | "days" | "minutes" | "tasks";
export type AchievementStats = {
  longestStreak: number;
  studyDays: number;
  minutes: number;
  completedTasks: number;
};
export type Achievement = {
  id: string;
  kind: AchievementKind;
  name: string;
  description: string;
  current: number;
  target: number;
  unit: string;
  tier: number;
  achieved: boolean;
  progress: number;
};
const RULES: ReadonlyArray<{
  kind: AchievementKind;
  stat: keyof AchievementStats;
  unit: string;
  label: string;
  levels: ReadonlyArray<readonly [number, string]>;
}> = [
  { kind: "streak", stat: "longestStreak", unit: "天", label: "最长连续学习", levels: [[3,"三日启程"],[7,"七日不间断"],[14,"两周坚持"],[30,"月度坚持者"],[100,"百日同行"]] },
  { kind: "days", stat: "studyDays", unit: "天", label: "累计学习", levels: [[10,"学习收藏家"],[30,"学习习惯养成"],[100,"百日学习家"],[365,"四季相伴"]] },
  { kind: "minutes", stat: "minutes", unit: "小时", label: "累计学习时长", levels: [[1,"时间初积累"],[10,"时间积累者"],[50,"专注进阶"],[100,"百小时坚持"],[500,"时间长跑者"]] },
  { kind: "tasks", stat: "completedTasks", unit: "项", label: "当前已完成任务", levels: [[1,"第一项任务"],[10,"任务小能手"],[50,"行动进阶"],[100,"百项行动"]] },
];
export function buildAchievements(stats: AchievementStats): Achievement[] {
  return RULES.flatMap((rule) => rule.levels.map(([goal, name], tier) => {
    const target = rule.kind === "minutes" ? goal * 60 : goal;
    const value = stats[rule.stat];
    const current = Math.min(target, Math.max(0, Number.isFinite(value) ? value : 0));
    return {
      id: `${rule.kind}-${goal}`, kind: rule.kind, name, tier,
      description: `${rule.label} ${goal} ${rule.unit}`,
      current, target, unit: rule.unit,
      achieved: current >= target, progress: current / target,
    };
  }));
}
/** One strongest reached tier plus one nearest next goal, never all 18 on the dashboard. */
export function selectAchievementHighlights(items: readonly Achievement[]): Achievement[] {
  const reached = items.filter((m) => m.achieved).sort((a, b) => b.tier - a.tier);
  const next = RULES.flatMap(({kind}) => {
    const item = items.find((m) => m.kind === kind && !m.achieved);
    return item ? [item] : [];
  }).sort((a, b) => b.progress - a.progress);
  const first = reached[0];
  if (!first) return next.slice(0, 2);
  const second = next[0] ?? reached.find((m) => m.kind !== first.kind) ?? reached[1];
  return second ? [first, second] : [first];
}
export function achievementProgressLabel(m: Achievement): string {
  if (m.achieved) return "已达成";
  const value = (n: number) => m.kind === "minutes" ? String(Math.floor(n / 6) / 10) : String(n);
  return `${value(m.current)} / ${value(m.target)} ${m.unit}`;
}
