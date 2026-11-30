import { cn } from "@/lib/utils";
import {
  Bell,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageCircle,
  Pencil,
  Timer,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { useGetCallerUserProfile } from "../hooks/useQueries";
import ProfileSetup from "./ProfileSetup";

export type Page =
  | "dashboard"
  | "plan"
  | "history"
  | "focus"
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
}[] = [
  {
    id: "dashboard",
    label: "荣誉小窝",
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    id: "plan",
    label: "学习计划",
    icon: <ListChecks className="w-5 h-5" />,
  },
  {
    id: "history",
    label: "历史记录",
    icon: <History className="w-5 h-5" />,
  },
  {
    id: "focus",
    label: "开始专注",
    icon: <Timer className="w-5 h-5" />,
  },
  {
    id: "reminders",
    label: "提醒",
    icon: <Bell className="w-5 h-5" />,
  },
  {
    id: "study-tips",
    label: "学习建议",
    icon: <MessageCircle className="w-5 h-5" />,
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
  const { logout, username } = useAuth();
  const { data: profile } = useGetCallerUserProfile();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const handleLogout = () => {
    logout();
  };

  const handleNavigate = (page: Page) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const userName = profile?.name ?? username ?? "";

  return (
    <div className={cn("bg-background flex flex-col", currentPage === "study-tips" ? "h-dvh overflow-hidden" : "min-h-screen")}>
      {/* 手机端顶部栏（桌面端隐藏） */}
      <div className="md:hidden shrink-0 sticky top-0 z-30 flex items-center gap-3 h-16 px-4 bg-sidebar border-b border-sidebar-border">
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

      <div className="flex flex-1 min-h-0">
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
            "fixed md:sticky top-0 z-50 md:z-auto w-72 md:w-56 xl:w-64 h-dvh bg-sidebar border-r border-sidebar-border flex flex-col shrink-0 transition-transform duration-300 ease-in-out",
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
          <div className="px-4 py-3 border-b border-sidebar-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-xl shrink-0">
                {profile?.avatar ?? "🐱"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-base text-foreground truncate">
                  {userName}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {profile?.signature || "这个人很懒，什么都没写"}
                </p>
                <p className="text-[11px] text-muted-foreground/70 truncate">
                  账号：{username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                aria-label="编辑资料"
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-sidebar-accent transition-colors shrink-0"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          </div>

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
                {item.icon}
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
        <main className={cn("flex-1 min-w-0 flex flex-col", currentPage === "study-tips" ? "min-h-0 overflow-hidden" : "overflow-auto")}>
          <div className="flex-1 min-h-0 flex flex-col">{children}</div>

          {/* Footer：内容不足一屏时也固定在底部 */}
          {currentPage !== "study-tips" && <footer className="text-center py-5 text-xs text-muted-foreground px-4 border-t border-border/60">
            © {new Date().getFullYear()} StudyFlow · 学习伙伴 🐾
          </footer>}
        </main>
      </div>
      <ProfileSetup open={editOpen} onOpenChange={setEditOpen} />
    </div>
  );
}
