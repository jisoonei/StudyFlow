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
      toast.success("已记录学习！干得漂亮！🎉");
      setTimeout(() => {
        onSuccess();
      }, 1500);
    } catch {
      toast.error("记录学习失败");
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
            已记录！🎉
          </h2>
          <p className="text-muted-foreground mt-2">
            今天学得真棒！继续保持~ 🐾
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
          记录学习 ✏️
        </h1>
        <p className="text-muted-foreground mt-1">记录你的学习时间</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 22 }}
        whileHover={{ y: -3, scale: 1.015, boxShadow: "0 12px 32px -12px rgba(244,114,182,0.55)" }}
        className="bg-card rounded-3xl shadow-cat border border-border p-6"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label>科目</Label>
            <Select value={subjectId} onValueChange={setSubjectId}>
              <SelectTrigger
                className="rounded-xl"
                data-ocid="log_session.select"
              >
                <SelectValue placeholder="选择一个科目..." />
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
                    还没有科目——先添加一个吧！
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="duration">时长（分钟）</Label>
            <Input
              id="duration"
              type="number"
              min="1"
              placeholder="例如：45"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="rounded-xl"
              data-ocid="log_session.input"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">备注（可选）</Label>
            <Textarea
              id="notes"
              placeholder="学了什么？有什么心得..."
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
                记录中...
              </>
            ) : (
              "记录学习 🐾"
            )}
          </Button>
        </form>
      </motion.div>
    </div>
  );
}