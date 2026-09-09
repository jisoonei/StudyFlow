import { Button } from "@/components/ui/button";
import HoverCard from "@/components/HoverCard";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, Clock, Flame } from "lucide-react";
import { motion } from "motion/react";
import {
  useGetCallerUserProfile,
  useGetCurrentStats,
  useGetGoal,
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
  onLogSession: () => void;
}

export default function DashboardPage({ onLogSession }: Props) {
  const { data: stats, isLoading: statsLoading } = useGetCurrentStats();
  const { data: goal } = useGetGoal();
  const { data: profile } = useGetCallerUserProfile();

  const msgIndex = new Date().getDate() % MOTIVATIONAL_MESSAGES.length;
  const message = MOTIVATIONAL_MESSAGES[msgIndex];

  const todayMinutes = stats ? Number(stats.totalToday) : 0;
  const weekMinutes = stats ? Number(stats.totalWeek) : 0;
  const streak = stats ? Number(stats.streak) : 0;
  const goalMinutes = goal ? Number(goal.dailyMinutes) : 0;
  const progressPct =
    goalMinutes > 0
      ? Math.min(100, Math.round((todayMinutes / goalMinutes) * 100))
      : 0;

  const greeting = profile?.name ? `你好，${profile.name}！🌸` : "你好，小学霸！🌸";

  return (
    <div className="p-6 max-w-5xl mx-auto" data-ocid="dashboard.page">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-extrabold text-foreground">{greeting}</h1>
        <p className="text-muted-foreground mt-1">{message}</p>
      </motion.div>

      {/* Mascot + CTA hero */}
      <HoverCard
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="p-6 mb-6 flex items-center gap-6"
      >
        <motion.img
          src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
          alt="Study Cat"
          className="w-28 h-28 object-contain shrink-0 drop-shadow-md"
          whileHover={{ y: [0, -6, 0, 6, 0] }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
        />
        <div className="flex-1">
          <p className="font-bold text-lg text-foreground">准备好学习了吗？📚</p>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            记录一次学习，让连续打卡不断档！
          </p>
          <Button
            onClick={onLogSession}
            className="rounded-2xl bg-primary text-primary-foreground font-bold px-6 shadow-cat-pink hover:opacity-90"
            data-ocid="dashboard.primary_button"
          >
            ✏️ 记录学习
          </Button>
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

      {/* Daily goal progress */}
      {goalMinutes > 0 && (
        <HoverCard
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-5"
          data-ocid="dashboard.goal.card"
        >
          <div className="flex justify-between items-center mb-3">
            <p className="font-bold text-foreground">🎯 每日目标</p>
            <span className="text-sm font-semibold text-muted-foreground">
              {todayMinutes}/{goalMinutes} 分钟
            </span>
          </div>
          <Progress value={progressPct} className="h-3 rounded-full" />
          <p className="text-xs text-muted-foreground mt-2">
            {progressPct >= 100
              ? "🎉 目标达成！你太棒了！"
              : `已完成 ${progressPct}% —— 继续加油！💪`}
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