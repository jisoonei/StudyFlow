import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Loader2, Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import type { Subject } from "../backend.d";
import {
  useAddSubject,
  useDeleteSubject,
  useGetSubjects,
} from "../hooks/useQueries";

const PRESET_COLORS = [
  "#FFB7C5",
  "#C8B4E3",
  "#B4D4E3",
  "#B4E3C8",
  "#E3D4B4",
  "#F5C6B4",
  "#B4B4E3",
  "#E3B4D4",
  "#C8E3B4",
  "#E3C8B4",
];

export default function SubjectsPage() {
  const { data: subjects, isLoading } = useGetSubjects();
  const addSubject = useAddSubject();
  const deleteSubject = useDeleteSubject();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [goalStr, setGoalStr] = useState("");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const dailyGoal =
      goalStr && Number(goalStr) > 0
        ? BigInt(Math.round(Number(goalStr)))
        : null;
    try {
      await addSubject.mutateAsync({ name: name.trim(), color, dailyGoal });
      toast.success(`"${name.trim()}" added! 📚`);
      setName("");
      setGoalStr("");
      setColor(PRESET_COLORS[0]);
      setOpen(false);
    } catch {
      toast.error("Failed to add subject");
    }
  };

  const handleDelete = async (subject: Subject) => {
    try {
      await deleteSubject.mutateAsync(subject.id);
      toast.success(`"${subject.name}" removed`);
    } catch {
      toast.error("Failed to delete subject");
    }
  };

  return (
    <div className="p-6 max-w-2xl mx-auto" data-ocid="subjects.page">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-foreground">
            My Subjects 📚
          </h1>
          <p className="text-muted-foreground mt-1">
            Organize your study topics
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              className="rounded-2xl bg-primary text-primary-foreground font-bold shadow-cat-pink hover:opacity-90"
              data-ocid="subjects.open_modal_button"
            >
              <Plus className="w-4 h-4 mr-1" /> Add Subject
            </Button>
          </DialogTrigger>
          <DialogContent
            className="rounded-3xl border-border shadow-cat max-w-sm"
            data-ocid="subjects.dialog"
          >
            <DialogHeader>
              <DialogTitle className="font-extrabold">
                New Subject 🌸
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label>Subject name</Label>
                <Input
                  placeholder="e.g. Mathematics"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="rounded-xl"
                  data-ocid="subjects.input"
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label>Color tag</Label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className="w-8 h-8 rounded-full border-2 transition-all"
                      style={{
                        backgroundColor: c,
                        borderColor:
                          color === c ? "oklch(0.25 0.05 300)" : "transparent",
                        transform: color === c ? "scale(1.2)" : "scale(1)",
                      }}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Daily goal (minutes, optional)</Label>
                <Input
                  type="number"
                  min="1"
                  placeholder="e.g. 60"
                  value={goalStr}
                  onChange={(e) => setGoalStr(e.target.value)}
                  className="rounded-xl"
                  data-ocid="subjects.goal.input"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-xl"
                  onClick={() => setOpen(false)}
                  data-ocid="subjects.cancel_button"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={!name.trim() || addSubject.isPending}
                  className="flex-1 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90"
                  data-ocid="subjects.submit_button"
                >
                  {addSubject.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Adding...
                    </>
                  ) : (
                    "Add 🌸"
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-3" data-ocid="subjects.loading_state">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : !subjects?.length ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
          data-ocid="subjects.empty_state"
        >
          <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-40" />
          <p className="text-muted-foreground font-semibold">
            No subjects yet!
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Add your first subject to start tracking 🐱
          </p>
        </motion.div>
      ) : (
        <ul className="space-y-3" data-ocid="subjects.list">
          <AnimatePresence>
            {subjects.map((subject, idx) => (
              <motion.li
                key={subject.id.toString()}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ delay: idx * 0.05 }}
                className="bg-card rounded-2xl shadow-cat border border-border p-4 flex items-center gap-4"
                data-ocid={`subjects.item.${idx + 1}`}
              >
                <div
                  className="w-4 h-4 rounded-full shrink-0 shadow-sm"
                  style={{ backgroundColor: subject.color }}
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-foreground truncate">
                    {subject.name}
                  </p>
                  {subject.dailyGoal !== undefined &&
                    subject.dailyGoal !== null && (
                      <p className="text-xs text-muted-foreground">
                        🎯 Goal: {Number(subject.dailyGoal)} min/day
                      </p>
                    )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(subject)}
                  disabled={deleteSubject.isPending}
                  className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
                  data-ocid={`subjects.delete_button.${idx + 1}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
