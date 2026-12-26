import OrganizerSync from "./components/OrganizerSync";
import type { Prefill } from "./lib/companion/parse";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { useLayoutEffect, useRef, useState } from "react";
import { dateKey } from "./lib/calendar";
import type { CalendarState } from "./components/Footprints";
import Layout, { type Page } from "./components/Layout";
import ProfileSetup from "./components/ProfileSetup";
import ReminderWatcher from "./components/ReminderWatcher";
import { useAuth } from "./hooks/useAuth";
import { useGetCallerUserProfile } from "./hooks/useQueries";
import StudyDesk from "./components/StudyDesk";
import DashboardPage from "./pages/DashboardPage";
import FocusPage from "./pages/FocusPage";
import HistoryPage from "./pages/HistoryPage";
import LoginPage from "./pages/LoginPage";
import PlanPage, { startTaskTimer } from "./pages/PlanPage";
import RemindersPage from "./pages/RemindersPage";
import StudyTipsPage from "./pages/StudyTipsPage";
import { toast } from "sonner";
import { api } from "./api/client";
import { getActiveTimer } from "./lib/timer";
import { loadCountdowns, daysLeft } from "./lib/countdowns";
import { validReminderLink, type Reminder, type ReminderLink, type ReminderDraftRequest } from "./lib/reminders";

export default function App() {
  useLayoutEffect(() => {
    const warn = () => toast.error("本机存储不可用，刷新或关闭页面可能丢失本次计时");
    window.addEventListener("studyflow:timer-storage-error", warn);
    return () => window.removeEventListener("studyflow:timer-storage-error", warn);
  }, []);
  const { token, username, isInitializing } = useAuth();
  const isAuthenticated = !!token;

  const {
    data: profile,
    isLoading: profileLoading,
    isFetched,
  } = useGetCallerUserProfile();
  const [currentPage, setCurrentPage] = useState<Page>("dashboard");
  const [calendar, setCalendar] = useState<CalendarState>(() => ({
    month: dateKey(Date.now()).slice(0, 7),
  }));
  const [editing, setEditing] = useState(false);
  const [analysis, setAnalysis] = useState(false);

  const targetBusy=useRef(false);
  const currentUser=useRef(username);
  currentUser.current=username;
  const [reminderDraft,setReminderDraft]=useState<ReminderDraftRequest|null>(null);
  const [reminderLaunch,setReminderLaunch]=useState<ReminderLink|null>(null);
  const [prefill,setPrefill]=useState<{owner:string; value:Prefill}|null>(null);
  const draft = prefill && prefill.owner===username ? prefill.value : null;
  useLayoutEffect(()=>{setPrefill(null);},[username, token]);
  function showDraft(value:Prefill) {
    if (!username) return;
    navigate(value.kind==="task"?"plan":value.kind==="focus"?"focus":"reminders");
    setPrefill({owner:username,value});
    if (value.kind==="focus") setReminderLaunch({kind:"focus",mode:"free",minutes:value.minutes,description:""});
  }
  function navigate(page: Page, detail?: CalendarState) {
    if(page==="plan" && getActiveTimer()==="focus") page="focus";
    setPrefill(null);
    setReminderDraft(null);
    setReminderLaunch(null);
    history.replaceState(
      { page: currentPage, calendar, analysis, scroll: window.scrollY },
      "",
    );
    history.pushState(
      { page, calendar: detail ?? calendar, analysis: page === "history" },
      "",
    );
    setCurrentPage(page);
    setAnalysis(page === "history");
    if (detail) setCalendar(detail);
    window.scrollTo(0, 0);
  }
  useLayoutEffect(() => {
    const restore = (e: PopStateEvent) => {
      setPrefill(null);setReminderDraft(null);setReminderLaunch(null);
      setCurrentPage(
        e.state?.page === "me" ? "dashboard" : (e.state?.page ?? "dashboard"),
      );
      if (e.state?.calendar) setCalendar(e.state.calendar);
      setAnalysis(!!e.state?.analysis);
      requestAnimationFrame(() => window.scrollTo(0, e.state?.scroll ?? 0));
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  useLayoutEffect(()=>{
    if(!token||!username||!("serviceWorker" in navigator))return;
    const url=new URL(location.href);
    if(url.searchParams.get("view")==="reminders"){
      url.searchParams.delete("view");
      history.replaceState(history.state,"",url);
      setCurrentPage("reminders");
    }
    const receive=(e:MessageEvent)=>{if(e.data==="sf-open-reminders")setCurrentPage("reminders")};
    navigator.serviceWorker.addEventListener("message",receive);
    return ()=>navigator.serviceWorker.removeEventListener("message",receive);
  },[token,username]);
  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center sf-a1-canvas">
        <div className="text-center">
          <div className="w-24 h-24 mx-auto mb-4">
            <img
              src={`${import.meta.env.BASE_URL}desk/reach.webp`}
              alt="小水獭正在准备学习空间"
              className="w-full h-full object-contain animate-float"
            />
          </div>
          <Skeleton className="h-3 w-32 mx-auto rounded-full" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <LoginPage />
        <Toaster />
      </>
    );
  }

  const showProfileSetup =
    isAuthenticated && !profileLoading && isFetched && profile === null;

  const handleStartTask = async (id: number) => {
    if (await startTaskTimer(id)) navigate("plan");
  };

  const scheduleReminder=(request:ReminderDraftRequest)=>{navigate("reminders");setReminderDraft(request);};
  async function openReminderTarget(r:Reminder):Promise<boolean>{
    const l=r.link;
    if(!validReminderLink(l)){toast.error("关联已失效，请编辑提醒。");navigate("reminders");return false;}
    if(targetBusy.current)return false;
    if(getActiveTimer()){toast.warning("请先结束当前计时，再查看安排。");return false;}
    targetBusy.current=true;
    try{
      if(l.kind==="task"){
        if(l.owner!==username){toast.error("关联任务不属于当前账号，请编辑提醒。");return false;}
        try{
          const tasks=await api.getTasks("todo");
          if(currentUser.current!==username)return false;
          if(!tasks.some(t=>t.id===l.taskId&&t.status==="todo")){toast.error("该任务已完成或删除，请编辑提醒。");return false;}
        }catch{toast.error("无法核对任务，请稍后重试。");return false;}
        if(getActiveTimer()){toast.warning("请先结束当前计时，再查看安排。");return false;}
        navigate("plan");setReminderLaunch(l);return true;
      }
      if(l.kind==="exam"&&!loadCountdowns().some(e=>e.id===l.examId&&daysLeft(e.date)>=0)){toast.error("倒数日已结束或删除，请编辑提醒。");return false;}
      navigate("focus");setReminderLaunch(l);return true;
    }finally{targetBusy.current=false;}
  }
  const renderPage = () => {
    switch (currentPage) {
      case "dashboard":
        return (
          <DashboardPage
            onEdit={() => setEditing(true)}
            onNavigate={navigate}
            onRoom={() => navigate("room")}
            onStartTask={handleStartTask}
            onStartPlan={() => navigate("plan")}
            onStartFocus={() => navigate("focus")}
            calendar={calendar}
            onMonth={setCalendar}
            onDetail={(date) => navigate("history", date)}
          />
        );
      case "room":
        return (
          <div className="sf-home sf-page-container">
            <header>
              <h1>荣誉小窝</h1>
              <button type="button" onClick={() => navigate("history")}>
                翻翻历史 ›
              </button>
            </header>
            <StudyDesk />
          </div>
        );
      case "plan":
        return <PlanPage onFree={()=>navigate("focus")} prefill={draft?.kind==="task"?draft:null} onSchedule={scheduleReminder} reminderTask={reminderLaunch?.kind==="task"?reminderLaunch:null} />;
      case "history":
        return (
          <HistoryPage
            analysis={analysis}
            onTab={setAnalysis}
            calendar={calendar}
            onChange={setCalendar}
          />
        );
      case "focus":
        return <FocusPage onSchedule={scheduleReminder} reminderLaunch={reminderLaunch?.kind==="task"?null:reminderLaunch} />;
      case "reminders":
        return <RemindersPage prefill={draft?.kind==="reminder"?draft:null} initialDraft={reminderDraft} onOpenTarget={openReminderTarget} />;
      case "study-tips":
        return <StudyTipsPage key={username} onPrefill={showDraft} onNavigate={navigate} onStartTask={handleStartTask} />;
    }
  };

  return (
    <OrganizerSync key={username} owner={username ?? ""}>
      <Layout
        onEdit={() => setEditing(true)}
        currentPage={currentPage}
        onNavigate={navigate}
      >
        {renderPage()}
      </Layout>
      <ProfileSetup
        open={showProfileSetup || editing}
        onOpenChange={showProfileSetup ? undefined : setEditing}
      />
      <ReminderWatcher onOpenTarget={openReminderTarget} />
      <Toaster />
    </OrganizerSync>
  );
}
