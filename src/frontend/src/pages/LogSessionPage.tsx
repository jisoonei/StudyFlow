import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { useAddSession, useGetSubjects } from "../hooks/useQueries";

interface Props {
  onSuccess: () => void;
}

export default function LogSessionPage({ onSuccess }: Props) {
  const { data: subjects } = useGetSubjects();
  const addSession = useAddSession();

  const [subjectId, setSubjectId] = useState("");
  const [duration, setDuration] = useState("");
  const [notes, setNotes] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId || !duration || Number(duration) <= 0) return;
    try {
      await addSession.mutateAsync({
        subjectId: BigInt(subjectId),
        duration: BigInt(Math.round(Number(duration))),
        notes: notes.trim() || null,
      });
      setSubmitted(true);
      toast.success("Session logged! Great work! 🎉");
      setTimeout(() => {
        onSuccess();
      }, 1500);
    } catch {
      toast.error("Failed to log session");
    }
  };

  if (submitted) {
    return (
      <div
        className="p-6 max-w-md mx-auto flex flex-col items-center justify-center min-h-96"
        data-ocid="log_session.success_state"
      >
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-center"
        >
          <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-4" />
          <h2 className="text-2xl font-extrabold text-foreground">
            Logged! 🎉
          </h2>
          <p className="text-muted-foreground mt-2">
            Paw-some work today! Keep it up~ 🐾
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-md mx-auto" data-ocid="log_session.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-extrabold text-foreground">
          Log Session ✏️
        </h1>
        <p className="text-muted-foreground mt-1">Record your study time</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-3xl shadow-cat border border-border p-6"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label>Subject</Label>
            <Select value={subjectId} onValueChange={setSubjectId}>
              <SelectTrigger
                className="rounded-xl"
                data-ocid="log_session.select"
              >
                <SelectValue placeholder="Pick a subject..." />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {subjects?.map((s) => (
                  <SelectItem key={s.id.toString()} value={s.id.toString()}>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.name}
                    </div>
                  </SelectItem>
                ))}
                {(!subjects || subjects.length === 0) && (
                  <SelectItem value="_" disabled>
                    No subjects yet — add one first!
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="duration">Duration (minutes)</Label>
            <Input
              id="duration"
              type="number"
              min="1"
              placeholder="e.g. 45"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="rounded-xl"
              data-ocid="log_session.input"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              placeholder="What did you study? Any reflections..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-xl resize-none"
              rows={3}
              data-ocid="log_session.textarea"
            />
          </div>

          <Button
            type="submit"
            disabled={
              !subjectId ||
              !duration ||
              Number(duration) <= 0 ||
              addSession.isPending
            }
            className="w-full rounded-2xl bg-primary text-primary-foreground font-bold py-5 shadow-cat-pink hover:opacity-90"
            data-ocid="log_session.submit_button"
          >
            {addSession.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Logging...
              </>
            ) : (
              "Log Session 🐾"
            )}
          </Button>
        </form>
      </motion.div>
    </div>
  );
}
