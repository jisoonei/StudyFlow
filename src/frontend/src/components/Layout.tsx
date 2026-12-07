import {
  Bell,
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
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { useGetCallerUserProfile } from "../hooks/useQueries";
import { previewBooks } from "../lib/homePreview";
import ProfileSetup from "./ProfileSetup";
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
export type Page =
  | "me"
  | (typeof primary)[number][0]
  | (typeof extra)[number][0];
interface Props {
  children: React.ReactNode;
  currentPage: Page;
  onNavigate: (page: Page) => void;
}

export default function Layout({ children, currentPage, onNavigate }: Props) {
  const { logout, username } = useAuth();
  const { data: profile } = useGetCallerUserProfile();
  const [editOpen, setEditOpen] = useState(false);
  const chat = currentPage === "study-tips";
  const identity = (
    <button
      type="button"
      className="sf-user"
      onClick={() =>
        currentPage === "me" ? setEditOpen(true) : onNavigate("me")
      }
      aria-label={currentPage === "me" ? "编辑资料" : "我的"}
    >
      <span>{profile?.avatar ?? "🦦"}</span>
      <strong className="truncate">{profile?.name ?? username}</strong>
      <Pencil size={16} />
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
      <main className={currentPage === "dashboard" ? "" : "workspace-page"}>
        {currentPage === "me" ? (
          <section className="sf-me">
            <h1 className="page-title">我的</h1>
            {identity}
            <div className="md:hidden">{more}</div>
            <button type="button" onClick={() => onNavigate("focus")}>
              <Timer size={20} />
              专注与考试倒计时
            </button>
            {exit}
          </section>
        ) : (
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        )}
        {!chat && (
          <footer className="py-5 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} StudyFlow · 学习伙伴
          </footer>
        )}
      </main>
      <ProfileSetup open={editOpen} onOpenChange={setEditOpen} />
    </div>
  );
}
