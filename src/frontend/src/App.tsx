import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { useLayoutEffect, useState } from "react";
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

export default function App() {
  const { token, isInitializing } = useAuth();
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

  function navigate(page: Page, detail?: CalendarState) {
    history.replaceState(
      { page: currentPage, calendar, analysis, scroll: window.scrollY },
      "",
    );
    history.pushState(
      { page, calendar: detail ?? calendar, analysis: !!detail },
      "",
    );
    setCurrentPage(page);
    setAnalysis(!!detail);
    if (detail) setCalendar(detail);
    window.scrollTo(0, 0);
  }
  useLayoutEffect(() => {
    const restore = (e: PopStateEvent) => {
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

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4">
            <img
              src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
              alt="Loading"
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

  const handleStartTask = (id: number) => {
    if (startTaskTimer(id)) navigate("plan");
  };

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
        return <PlanPage />;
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
        return <FocusPage />;
      case "reminders":
        return <RemindersPage />;
      case "study-tips":
        return <StudyTipsPage />;
    }
  };

  return (
    <>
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
      <ReminderWatcher />
      <Toaster />
    </>
  );
}
