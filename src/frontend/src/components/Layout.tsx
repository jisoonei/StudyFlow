import {
  Bell,
  Ellipsis,
  BookOpen,
  Armchair,
  House,
  ListChecks,
  LogOut,
  MessageCircle,
  Pencil,
  Timer,
} from "lucide-react";
import { MotionConfig } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { startPageEntry } from "../lib/pageTransition";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { useAuth } from "../hooks/useAuth";
import { useGetCallerUserProfile } from "../hooks/useQueries";
import { previewBooks } from "../lib/homePreview";

import "./home.css";

const primary = [
  ["dashboard", "首页", House],
  ["plan", "计划", ListChecks],
  ["focus", "专注", Timer],
  ["history", "历史", BookOpen],
  ["room", "小窝", Armchair],
] as const;
const extra = [
  ["reminders", "学习提醒", Bell],
  ["study-tips", "学习搭子", MessageCircle],
] as const;
export type Page = (typeof primary)[number][0] | (typeof extra)[number][0];
interface Props {
  children: React.ReactNode;
  onEdit: () => void;
  currentPage: Page;
  onNavigate: (page: Page) => void;
}

export function MobileMore({ onNavigate }: Pick<Props, "onNavigate">) {
  const { logout } = useAuth();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="md:hidden grid place-items-center w-10 h-11 rounded-full"
        aria-label="更多"
      >
        <Ellipsis size={21} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40 rounded-2xl p-1.5">
        {extra.map(([id, label, Icon]) => (
          <DropdownMenuItem
            className="min-h-11"
            key={id}
            onSelect={() => onNavigate(id)}
          >
            <Icon />
            {label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11" onSelect={logout}>
          <LogOut />
          {previewBooks !== null ? "退出样例" : "退出登录"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function Layout({
  children,
  currentPage,
  onNavigate,
  onEdit,
}: Props) {
  const { logout, username } = useAuth();
  const { data: profile } = useGetCallerUserProfile();

  const chat = currentPage === "study-tips";
  const mainRef = useRef<HTMLElement>(null);
  const previousPage = useRef(currentPage);
  useLayoutEffect(() => {
    const changed = previousPage.current !== currentPage;
    previousPage.current = currentPage;
    const main = mainRef.current;
    if (!changed || !main || document.visibilityState === "hidden") return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches) return;
    // Run on the already committed content, never delay navigation or key/remount the layout.
    const cancel = startPageEntry(main, currentPage);
    const onPreferenceChange = () => { if (preference.matches) cancel(); };
    const onVisibilityChange = () => { if (document.visibilityState === "hidden") cancel(); };
    preference.addEventListener("change", onPreferenceChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancel();
      preference.removeEventListener("change", onPreferenceChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [currentPage]);
  const identity = (
    <button
      type="button"
      className="sf-user"
      onClick={onEdit}
      aria-label="编辑资料"
    >
      <span className="sf-user-avatar" aria-hidden="true">{profile?.avatar ?? "🦦"}</span>
      <span className="sf-user-name"><strong className="truncate" title={profile?.name ?? username ?? undefined}>{profile?.name ?? username}</strong><Pencil size={16} aria-hidden="true" /></span>
    </button>
  );
  const exit = (
    <button type="button" onClick={logout} data-ocid="nav.logout_button">
      <LogOut size={18} />
      {previewBooks !== null ? "退出样例" : "退出登录"}
    </button>
  );
  const more = extra.map(([id, label, Icon]) => (
    <button
      type="button"
      key={id}
      aria-current={currentPage === id ? "page" : undefined}
      onClick={() => onNavigate(id)}
      data-ocid={`nav.${id}.link`}
    >
      <Icon size={20} />
      {label}
    </button>
  ));
  return (
    <div className={`sf-shell ${chat ? "sf-chat" : ""}`}>
      <aside className="sf-side">
        <img src="/desk/logo.webp" width="138" height="46" alt="StudyFlow" />
        {identity}
        <nav aria-label="主导航">
          {primary.map(([id, label, Icon]) => (
            <button
              type="button"
              key={id}
              aria-current={currentPage === id ? "page" : undefined}
              onClick={() => onNavigate(id)}
              data-ocid={`nav.${id}.link`}
            >
              <Icon size={22} strokeWidth={1.9} />
              <span className="md:hidden">{label}</span>
              <span className="hidden md:inline">
                {
                  {
                    dashboard: "学习面板",
                    plan: "学习计划",
                    focus: "开始专注",
                    history: "历史记录",
                    room: "荣誉小窝",
                  }[id]
                }
              </span>
            </button>
          ))}
        </nav>
        <div className="sf-aux">{more}</div>
        {exit}
      </aside>
      <main ref={mainRef} className={currentPage === "dashboard" ? "" : "workspace-page"}>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
        {!chat && (
          <footer className="py-5 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} StudyFlow · 学习伙伴
          </footer>
        )}
      </main>
    </div>
  );
}
