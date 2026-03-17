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
      toast.success("Goal updated! Keep it up! 🎯");
    } catch {
      toast.error("Failed to update goal");
    }
  };

  return (
    <div className="p-6 max-w-md mx-auto" data-ocid="goals.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-extrabold text-foreground">Goals 🎯</h1>
        <p className="text-muted-foreground mt-1">
          Set your daily study target
        </p>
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
                Current Goal
              </p>
              <p className="text-2xl font-extrabold text-foreground">
                {Number(goal.dailyMinutes)}{" "}
                <span className="text-sm font-semibold text-muted-foreground">
                  min/day
                </span>
              </p>
            </div>
          </div>
        )}

        {!isLoading && !goal && (
          <div className="text-center py-4 mb-6">
            <p className="text-muted-foreground font-semibold">
              No goal set yet 🐱
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Set a daily study goal to track your progress!
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="goal-minutes">Daily goal (minutes)</Label>
            <Input
              id="goal-minutes"
              type="number"
              min="1"
              placeholder="e.g. 120"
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
                {m} min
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
                Saving...
              </>
            ) : goal ? (
              "Update Goal 🎯"
            ) : (
              "Set Goal 🎯"
            )}
          </Button>
        </form>
      </motion.div>

      {/* Motivational tips */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="mt-5 bg-card rounded-3xl shadow-cat border border-border p-5"
      >
        <p className="font-bold text-foreground mb-3">🌸 Study Tips</p>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li>
            🐾 <span>Start with 25-minute Pomodoro sessions</span>
          </li>
          <li>
            🐾 <span>Take 5-minute breaks every 30 minutes</span>
          </li>
          <li>
            🐾 <span>Aim for consistency over intensity</span>
          </li>
          <li>
            🐾 <span>Even 15 minutes a day builds great habits!</span>
          </li>
        </ul>
      </motion.div>
    </div>
  );
}
