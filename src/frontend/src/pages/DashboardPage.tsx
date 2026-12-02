import { Button } from "@/components/ui/button";
import HoverCard from "@/components/HoverCard";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, Clock, Flame, ListChecks } from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import {
  useGetCallerUserProfile,
  useGetCurrentStats,
  useGetTasks,
} from "../hooks/useQueries";

const MOTIVATIONAL_MESSAGES = [
  "做得太棒了！继续保持！🐾",
  "每一分钟都算数，小学霸！📖",
  "今天的进度太喵了！✨",
  "保持专注，保持舒适！☕",
  "你能行！小猫都相信你！🐱",
  "一步一步来，完美通关！🌸",
];

interface Props {
  onStartTask: (id: number) => void;
  onStartPlan: () => void;
  onStartFocus: () => void;
}

export default function DashboardPage({ onStartTask, onStartPlan, onStartFocus }: Props) {
  const { data: stats, isLoading: statsLoading } = useGetCurrentStats();
  const { data: todoTasks } = useGetTasks("todo");
  const { data: profile } = useGetCallerUserProfile();

  const msgIndex = new Date().getDate() % MOTIVATIONAL_MESSAGES.length;
  const message = MOTIVATIONAL_MESSAGES[msgIndex];

  const todayMinutes = stats ? Number(stats.totalToday) : 0;
  const weekMinutes = stats ? Number(stats.totalWeek) : 0;
  const streak = stats ? Number(stats.streak) : 0;
  const todoCount = todoTasks?.length ?? 0;

  // 下一项任务：按创建时间先到先做
  const nextTask = useMemo(() => {
    if (!todoTasks || todoTasks.length === 0) return null;
    return [...todoTasks].sort((a, b) => a.createdAt - b.createdAt)[0];
  }, [todoTasks]);

  const greeting = profile?.name ? `你好，${profile.name}！🌸` : "你好，小学霸！🌸";
  const todayLabel = new Date().toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
  });

  return (
    <div className="p-6 w-full" data-ocid="dashboard.page">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="page-title">{greeting}</h1>
        <p className="text-muted-foreground mt-1">
          {todayLabel} · {message}
        </p>
      </motion.div>

      {/* Mascot + CTA hero */}
      <HoverCard
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="p-6 mb-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6"
      >
        <motion.img
          src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
          alt="Study Cat"
          className="w-40 h-40 object-contain shrink-0 drop-shadow-md"
          whileHover={{ y: [0, -6, 0, 6, 0] }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
        />
        <div className="flex-1">
          <p className="font-bold text-xl text-foreground">准备好学习了吗？📚</p>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            记录一次学习，让连续打卡不断档！
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={onStartPlan}
              className="rounded-2xl bg-primary text-primary-foreground font-bold px-6 shadow-cat-pink hover:opacity-90"
              data-ocid="dashboard.primary_button"
            >
              去学习计划
            </Button>
            <Button
              onClick={onStartFocus}
              variant="outline"
              className="rounded-2xl font-bold px-6"
              data-ocid="dashboard.focus_button"
            >
              开始专注
            </Button>
            <Button asChild variant="outline" className="rounded-2xl font-bold px-6">
              <a href={`${import.meta.env.BASE_URL}desk/`}>水獭书桌试玩</a>
            </Button>
          </div>
        </div>
      </HoverCard>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          icon={<Clock className="w-5 h-5" />}
          label="今日"
          value={statsLoading ? null : `${todayMinutes} 分钟`}
          color="#FFB7C5"
          ocid="dashboard.today.card"
        />
        <StatCard
          icon={<CalendarDays className="w-5 h-5" />}
          label="本周"
          value={statsLoading ? null : `${weekMinutes} 分钟`}
          color="#C8B4E3"
          ocid="dashboard.week.card"
        />
        <StatCard
          icon={<Flame className="w-5 h-5" />}
          label="连续打卡"
          value={
            statsLoading ? null : `${streak} ${streak === 1 ? "天" : "天"}`
          }
          color="#FFD1A9"
          ocid="dashboard.streak.card"
        />
      </div>

      {/* Today's plan */}
      {todoCount > 0 && (
        <HoverCard
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-5"
          data-ocid="dashboard.plan.card"
        >
          <div className="flex justify-between items-center mb-3">
            <p className="font-bold text-foreground">今天的学习计划</p>
            <span className="text-sm font-semibold text-muted-foreground">
              {todoCount} 项待办
            </span>
          </div>
          {nextTask && (
            <div className="flex items-start gap-3 rounded-2xl bg-secondary/60 p-3">
              <div className="mt-0.5 shrink-0 text-primary">
                <ListChecks className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                  下一项
                </p>
                <p className="font-bold text-foreground truncate">
                  {nextTask.title}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  计划 {nextTask.plannedMinutes} 分钟
                  {nextTask.description ? ` · ${nextTask.description}` : ""}
                </p>
              </div>
              <Button
                onClick={() => onStartTask(nextTask.id)}
                size="sm"
                className="rounded-xl shrink-0 font-bold"
                data-ocid="dashboard.next_task_button"
              >
                开始
              </Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-2">
            今天的任务在等着你，去「学习计划」开始吧！
          </p>
        </HoverCard>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
  ocid,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | null;
  color: string;
  ocid: string;
}) {
  return (
    <HoverCard
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-5"
      data-ocid={ocid}
    >
      <div
        className="inline-flex items-center justify-center w-10 h-10 rounded-2xl mb-3"
        style={{ backgroundColor: `${color}40`, color }}
      >
        {icon}
      </div>
      <div className="text-2xl font-extrabold text-foreground">
        {value === null ? <Skeleton className="h-7 w-20" /> : value}
      </div>
      <p className="text-sm text-muted-foreground mt-0.5 font-semibold">
        {label}
      </p>
    </HoverCard>
  );
}