import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Target } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useGetGoal, useSetGoal } from "../hooks/useQueries";

export default function GoalsPage() {
  const { data: goal, isLoading } = useGetGoal();
  const setGoal = useSetGoal();
  const [minutes, setMinutes] = useState("");

  useEffect(() => {
    if (goal?.dailyMinutes !== undefined) {
      setMinutes(Number(goal.dailyMinutes).toString());
    }
  }, [goal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(minutes);
    if (!val || val <= 0) return;
    try {
      await setGoal.mutateAsync(BigInt(Math.round(val)));
      toast.success("目标已更新！继续保持！🎯");
    } catch {
      toast.error("更新目标失败");
    }
  };

  return (
    <div className="p-6 max-w-md mx-auto" data-ocid="goals.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-extrabold text-foreground">目标 🎯</h1>
        <p className="text-muted-foreground mt-1">设定你每天的学习目标</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-3xl shadow-cat border border-border p-6"
      >
        {/* Current goal display */}
        {!isLoading && goal && (
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-secondary mb-6">
            <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center">
              <Target className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wide">
                当前目标
              </p>
              <p className="text-2xl font-extrabold text-foreground">
                {Number(goal.dailyMinutes)}{" "}
                <span className="text-sm font-semibold text-muted-foreground">
                  分钟/天
                </span>
              </p>
            </div>
          </div>
        )}

        {!isLoading && !goal && (
          <div className="text-center py-4 mb-6">
            <p className="text-muted-foreground font-semibold">
              还没有设置目标 🐱
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              设定每日学习目标，跟踪你的进度吧！
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="goal-minutes">每日目标（分钟）</Label>
            <Input
              id="goal-minutes"
              type="number"
              min="1"
              placeholder="例如：120"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="rounded-xl"
              data-ocid="goals.input"
            />
          </div>

          {/* Presets */}
          <div className="flex gap-2 flex-wrap">
            {[30, 60, 90, 120, 180].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMinutes(m.toString())}
                className="px-3 py-1.5 rounded-xl text-sm font-semibold border border-border bg-muted hover:bg-secondary transition-colors"
              >
                {m} 分钟
              </button>
            ))}
          </div>

          <Button
            type="submit"
            disabled={!minutes || Number(minutes) <= 0 || setGoal.isPending}
            className="w-full rounded-2xl bg-primary text-primary-foreground font-bold py-5 shadow-cat-pink hover:opacity-90"
            data-ocid="goals.submit_button"
          >
            {setGoal.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                保存中...
              </>
            ) : goal ? (
              "更新目标 🎯"
            ) : (
              "设定目标 🎯"
            )}
          </Button>
        </form>
      </motion.div>

      {/* Motivational tips */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 22 }}
        whileHover={{ y: -3, scale: 1.015, boxShadow: "0 12px 32px -12px rgba(244,114,182,0.55)" }}
        className="mt-5 bg-card rounded-3xl shadow-cat border border-border p-5"
      >
        <p className="font-bold text-foreground mb-3">🌸 学习小贴士</p>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li>
            🐾 <span>先从 25 分钟的番茄钟开始</span>
          </li>
          <li>
            🐾 <span>每 30 分钟休息 5 分钟</span>
          </li>
          <li>
            🐾 <span>追求坚持，而不是一时的高强度</span>
          </li>
          <li>
            🐾 <span>哪怕每天 15 分钟，也能养成好习惯！</span>
          </li>
        </ul>
      </motion.div>
    </div>
  );
}