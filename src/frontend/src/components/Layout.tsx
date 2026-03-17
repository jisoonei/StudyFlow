import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BookOpen,
  History,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PlusCircle,
  Target,
  Timer,
} from "lucide-react";
import { useInternetIdentity } from "../hooks/useInternetIdentity";
import { useGetCallerUserProfile } from "../hooks/useQueries";

export type Page =
  | "dashboard"
  | "subjects"
  | "log"
  | "history"
  | "goals"
  | "pomodoro"
  | "reminders"
  | "study-tips";

interface Props {
  children: React.ReactNode;
  currentPage: Page;
  onNavigate: (page: Page) => void;
}

const navItems: {
  id: Page;
  label: string;
  icon: React.ReactNode;
  emoji: string;
}[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="w-4 h-4" />,
    emoji: "🏠",
  },
  {
    id: "subjects",
    label: "Subjects",
    icon: <BookOpen className="w-4 h-4" />,
    emoji: "📚",
  },
  {
    id: "log",
    label: "Log Session",
    icon: <PlusCircle className="w-4 h-4" />,
    emoji: "✏️",
  },
  {
    id: "history",
    label: "History",
    icon: <History className="w-4 h-4" />,
    emoji: "📋",
  },
  {
    id: "goals",
    label: "Goals",
    icon: <Target className="w-4 h-4" />,
    emoji: "🎯",
  },
  {
    id: "pomodoro",
    label: "Pomodoro",
    icon: <Timer className="w-4 h-4" />,
    emoji: "🍅",
  },
  {
    id: "reminders",
    label: "Reminders",
    icon: <Bell className="w-4 h-4" />,
    emoji: "🔔",
  },
  {
    id: "study-tips",
    label: "Study Tips",
    icon: <MessageCircle className="w-4 h-4" />,
    emoji: "💬",
  },
];

function PawIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="opacity-50"
      aria-hidden="true"
    >
      <title>Paw print decoration</title>
      <circle cx="8" cy="5" r="2.5" />
      <circle cx="16" cy="5" r="2.5" />
      <circle cx="4" cy="11" r="2" />
      <circle cx="20" cy="11" r="2" />
      <ellipse cx="12" cy="17" rx="6" ry="5" />
    </svg>
  );
}

export default function Layout({ children, currentPage, onNavigate }: Props) {
  const { clear, identity } = useInternetIdentity();
  const qc = useQueryClient();
  const { data: profile } = useGetCallerUserProfile();

  const handleLogout = async () => {
    await clear();
    qc.clear();
  };

  const userName =
    profile?.name ?? identity?.getPrincipal().toString().slice(0, 8);

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar */}
      <aside className="w-60 min-h-screen bg-sidebar border-r border-sidebar-border flex flex-col shrink-0">
        {/* Logo */}
        <div className="p-5 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <img
              src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
              alt="Study Cat"
              className="w-10 h-10 object-contain"
            />
            <div>
              <p className="font-extrabold text-foreground text-base leading-tight">
                StudyNeko
              </p>
              <p className="text-xs text-muted-foreground">✨ Stay focused!</p>
            </div>
          </div>
        </div>

        {/* User */}
        {userName && (
          <div className="px-4 py-3 border-b border-sidebar-border">
            <p className="text-xs text-muted-foreground">Studying as</p>
            <p className="font-bold text-sm text-foreground truncate">
              🐾 {userName}
            </p>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              data-ocid={`nav.${item.id}.link`}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all",
                currentPage === item.id
                  ? "bg-primary text-primary-foreground shadow-cat-pink"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <span>{item.emoji}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Paw decorations */}
        <div className="px-4 py-3 flex items-center gap-2 text-muted-foreground">
          <PawIcon />
          <PawIcon />
          <PawIcon />
        </div>

        {/* Logout */}
        <div className="p-3 border-t border-sidebar-border">
          <button
            type="button"
            onClick={handleLogout}
            data-ocid="nav.logout_button"
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        {children}

        {/* Footer */}
        <footer className="text-center py-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()}. Built with ❤️ using{" "}
          <a
            href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-foreground transition-colors"
          >
            caffeine.ai
          </a>
        </footer>
      </main>
    </div>
  );
}
