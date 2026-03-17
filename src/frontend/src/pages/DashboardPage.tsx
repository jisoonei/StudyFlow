import { Button } from "@/components/ui/button";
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
  "You're doing paw-some! Keep it up! 🐾",
  "Every minute counts, little scholar! 📖",
  "Meow-velous progress today! ✨",
  "Stay focused, stay cozy! ☕",
  "You've got this! The cat believes in you! 🐱",
  "One step at a time, purr-fectly! 🌸",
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

  const greeting = profile?.name
    ? `Hello, ${profile.name}! 🌸`
    : "Hello, scholar! 🌸";

  return (
    <div className="p-6 max-w-4xl mx-auto" data-ocid="dashboard.page">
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
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-3xl shadow-cat border border-border p-6 mb-6 flex items-center gap-6"
      >
        <motion.img
          src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
          alt="Study Cat"
          className="w-28 h-28 object-contain shrink-0 drop-shadow-md"
          animate={{ y: [-4, 4, -4] }}
          transition={{
            duration: 3,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />
        <div className="flex-1">
          <p className="font-bold text-lg text-foreground">
            Ready to study? 📚
          </p>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Log a study session and keep your streak going!
          </p>
          <Button
            onClick={onLogSession}
            className="rounded-2xl bg-primary text-primary-foreground font-bold px-6 shadow-cat-pink hover:opacity-90"
            data-ocid="dashboard.primary_button"
          >
            ✏️ Log a Session
          </Button>
        </div>
      </motion.div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          icon={<Clock className="w-5 h-5" />}
          label="Today"
          value={statsLoading ? null : `${todayMinutes} min`}
          color="#FFB7C5"
          delay={0.15}
          ocid="dashboard.today.card"
        />
        <StatCard
          icon={<CalendarDays className="w-5 h-5" />}
          label="This Week"
          value={statsLoading ? null : `${weekMinutes} min`}
          color="#C8B4E3"
          delay={0.2}
          ocid="dashboard.week.card"
        />
        <StatCard
          icon={<Flame className="w-5 h-5" />}
          label="Streak"
          value={
            statsLoading ? null : `${streak} ${streak === 1 ? "day" : "days"}`
          }
          color="#FFD1A9"
          delay={0.25}
          ocid="dashboard.streak.card"
        />
      </div>

      {/* Daily goal progress */}
      {goalMinutes > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-card rounded-3xl shadow-cat border border-border p-5"
          data-ocid="dashboard.goal.card"
        >
          <div className="flex justify-between items-center mb-3">
            <p className="font-bold text-foreground">🎯 Daily Goal</p>
            <span className="text-sm font-semibold text-muted-foreground">
              {todayMinutes}/{goalMinutes} min
            </span>
          </div>
          <Progress value={progressPct} className="h-3 rounded-full" />
          <p className="text-xs text-muted-foreground mt-2">
            {progressPct >= 100
              ? "🎉 Goal achieved! You're amazing!"
              : `${progressPct}% complete — keep going! 💪`}
          </p>
        </motion.div>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
  delay,
  ocid,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | null;
  color: string;
  delay: number;
  ocid: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="bg-card rounded-3xl shadow-cat border border-border p-5"
      data-ocid={ocid}
    >
      <div
        className="inline-flex items-center justify-center w-10 h-10 rounded-2xl mb-3"
        style={{ backgroundColor: `${color}40`, color }}
      >
        {icon}
      </div>
      <p className="text-2xl font-extrabold text-foreground">
        {value === null ? <Skeleton className="h-7 w-20" /> : value}
      </p>
      <p className="text-sm text-muted-foreground mt-0.5 font-semibold">
        {label}
      </p>
    </motion.div>
  );
}
