import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BookOpen,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  PlusCircle,
  Target,
  Timer,
  X,
} from "lucide-react";
import { useState } from "react";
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
    label: "荣誉小窝",
    icon: <LayoutDashboard className="w-5 h-5" />,
    emoji: "🎀",
  },
  {
    id: "subjects",
    label: "科目",
    icon: <BookOpen className="w-5 h-5" />,
    emoji: "📚",
  },
  {
    id: "log",
    label: "记录学习",
    icon: <PlusCircle className="w-5 h-5" />,
    emoji: "✏️",
  },
  {
    id: "history",
    label: "历史记录",
    icon: <History className="w-5 h-5" />,
    emoji: "📋",
  },
  {
    id: "goals",
    label: "目标",
    icon: <Target className="w-5 h-5" />,
    emoji: "🎯",
  },
  {
    id: "pomodoro",
    label: "番茄钟",
    icon: <Timer className="w-5 h-5" />,
    emoji: "🍅",
  },
  {
    id: "reminders",
    label: "提醒",
    icon: <Bell className="w-5 h-5" />,
    emoji: "🔔",
  },
  {
    id: "study-tips",
    label: "学习建议",
    icon: <MessageCircle className="w-5 h-5" />,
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
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await clear();
    qc.clear();
  };

  const handleNavigate = (page: Page) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const userName =
    profile?.name ?? identity?.getPrincipal().toString().slice(0, 8);

  return (
    <div className="min-h-screen bg-background">
      {/* 手机端顶部栏（桌面端隐藏） */}
      <div className="md:hidden sticky top-0 z-30 flex items-center gap-3 h-16 px-4 bg-sidebar border-b border-sidebar-border">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="打开菜单"
          className="p-2 -ml-2 rounded-xl text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
        >
          <Menu className="w-6 h-6" />
        </button>
        <img
          src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
          alt="Study Cat"
          className="w-9 h-9 object-contain"
        />
        <p className="font-extrabold text-foreground text-lg">StudyNeko</p>
      </div>

      <div className="flex">
        {/* 手机端遮罩 */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/40 md:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* 侧边栏：手机端为抽屉，桌面端常驻 */}
        <aside
          className={cn(
            "fixed md:sticky top-0 z-50 md:z-auto w-72 h-screen bg-sidebar border-r border-sidebar-border flex flex-col shrink-0 transition-transform duration-300 ease-in-out",
            mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
          )}
        >
          {/* Logo */}
          <div className="p-5 border-b border-sidebar-border">
            <div className="flex items-center gap-3">
              <img
                src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
                alt="Study Cat"
                className="w-20 h-20 object-contain drop-shadow-md"
              />
              <div className="flex-1">
                <p className="font-extrabold text-foreground text-xl leading-tight">
                  StudyNeko
                </p>
                <p className="text-sm text-muted-foreground">✨ 保持专注！</p>
              </div>
              {/* 手机端关闭按钮 */}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="关闭菜单"
                className="md:hidden p-2 rounded-xl text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* User */}
          {userName && (
            <div className="px-4 py-3 border-b border-sidebar-border">
              <p className="text-sm text-muted-foreground">当前用户</p>
              <p className="font-bold text-base text-foreground truncate">
                🐾 {userName}
              </p>
            </div>
          )}

          {/* Nav */}
          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                data-ocid={`nav.${item.id}.link`}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-base font-semibold transition-all",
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
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-base font-semibold text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
            >
              <LogOut className="w-5 h-5" />
              退出登录
            </button>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 min-w-0 overflow-auto">
          {children}

          {/* Footer */}
          <footer className="text-center py-6 text-xs text-muted-foreground px-4">
            © {new Date().getFullYear()} StudyFlow · 学习伙伴 🐾
          </footer>
        </main>
      </div>
    </div>
  );
}
