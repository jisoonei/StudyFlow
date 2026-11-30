import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { useState } from "react";
import Layout, { type Page } from "./components/Layout";
import ProfileSetup from "./components/ProfileSetup";
import ReminderWatcher from "./components/ReminderWatcher";
import { useAuth } from "./hooks/useAuth";
import { useGetCallerUserProfile } from "./hooks/useQueries";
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
    if (startTaskTimer(id)) setCurrentPage("plan");
  };

  const renderPage = () => {
    switch (currentPage) {
      case "dashboard":
        return <DashboardPage onStartTask={handleStartTask} onStartPlan={() => setCurrentPage("plan")} onStartFocus={() => setCurrentPage("focus")} />;
      case "plan":
        return <PlanPage />;
      case "history":
        return <HistoryPage />;
      case "focus":
        return <FocusPage />;
      case "reminders":
        return <RemindersPage />;
      case "study-tips":
        return <StudyTipsPage />;
      default:
        return <DashboardPage onStartTask={handleStartTask} onStartPlan={() => setCurrentPage("plan")} onStartFocus={() => setCurrentPage("focus")} />;
    }
  };

  return (
    <>
      <Layout currentPage={currentPage} onNavigate={setCurrentPage}>
        {renderPage()}
      </Layout>
      <ProfileSetup open={showProfileSetup} />
      <ReminderWatcher />
      <Toaster />
    </>
  );
}
