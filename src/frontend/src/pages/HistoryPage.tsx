import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, FileText, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import type { Session, Subject } from "../backend.d";
import {
  useDeleteSession,
  useGetSessions,
  useGetSubjects,
} from "../hooks/useQueries";

function formatDate(timestamp: bigint): string {
  const ms = Number(timestamp) / 1_000_000;
  const date = new Date(ms);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function HistoryPage() {
  const { data: sessions, isLoading: sessionsLoading } = useGetSessions();
  const { data: subjects } = useGetSubjects();
  const deleteSession = useDeleteSession();

  const subjectMap = new Map<string, Subject>();
  for (const s of subjects ?? []) {
    subjectMap.set(s.id.toString(), s);
  }

  const sorted = sessions
    ? [...sessions].sort((a, b) => Number(b.timestamp) - Number(a.timestamp))
    : [];

  const handleDelete = async (session: Session) => {
    try {
      await deleteSession.mutateAsync(session.id);
      toast.success("Session removed");
    } catch {
      toast.error("Failed to delete session");
    }
  };

  return (
    <div className="p-6 max-w-2xl mx-auto" data-ocid="history.page">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-extrabold text-foreground">History 📋</h1>
        <p className="text-muted-foreground mt-1">All your study sessions</p>
      </motion.div>

      {sessionsLoading ? (
        <div className="space-y-3" data-ocid="history.loading_state">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
          data-ocid="history.empty_state"
        >
          <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-40" />
          <p className="text-muted-foreground font-semibold">
            No sessions yet!
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Log your first study session to see it here 🐱
          </p>
        </motion.div>
      ) : (
        <ul className="space-y-3" data-ocid="history.list">
          <AnimatePresence>
            {sorted.map((session, idx) => {
              const subject = subjectMap.get(session.subjectId.toString());
              return (
                <motion.li
                  key={session.id.toString()}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: idx * 0.04 }}
                  className="bg-card rounded-2xl shadow-cat border border-border p-4 flex items-start gap-4"
                  data-ocid={`history.item.${idx + 1}`}
                >
                  <div
                    className="w-3 h-3 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: subject?.color ?? "#C8B4E3" }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-foreground">
                        {subject?.name ?? "Unknown"}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        {Number(session.duration)} min
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatDate(session.timestamp)}
                    </p>
                    {session.notes && (
                      <p className="text-sm text-muted-foreground mt-1.5 italic">
                        "{session.notes}"
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(session)}
                    disabled={deleteSession.isPending}
                    className="shrink-0 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    data-ocid={`history.delete_button.${idx + 1}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
