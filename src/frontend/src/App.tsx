import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { useState } from "react";
import Layout, { type Page } from "./components/Layout";
import ProfileSetup from "./components/ProfileSetup";
import { useInternetIdentity } from "./hooks/useInternetIdentity";
import { useGetCallerUserProfile } from "./hooks/useQueries";
import DashboardPage from "./pages/DashboardPage";
import GoalsPage from "./pages/GoalsPage";
import HistoryPage from "./pages/HistoryPage";
import LogSessionPage from "./pages/LogSessionPage";
import LoginPage from "./pages/LoginPage";
import PomodoroPage from "./pages/PomodoroPage";
import RemindersPage from "./pages/RemindersPage";
import StudyTipsPage from "./pages/StudyTipsPage";
import SubjectsPage from "./pages/SubjectsPage";

export default function App() {
  const { identity, isInitializing } = useInternetIdentity();
  const isAuthenticated = !!identity;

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

  const renderPage = () => {
    switch (currentPage) {
      case "dashboard":
        return <DashboardPage onLogSession={() => setCurrentPage("log")} />;
      case "subjects":
        return <SubjectsPage />;
      case "log":
        return <LogSessionPage onSuccess={() => setCurrentPage("dashboard")} />;
      case "history":
        return <HistoryPage />;
      case "goals":
        return <GoalsPage />;
      case "pomodoro":
        return <PomodoroPage />;
      case "reminders":
        return <RemindersPage />;
      case "study-tips":
        return <StudyTipsPage />;
      default:
        return <DashboardPage onLogSession={() => setCurrentPage("log")} />;
    }
  };

  return (
    <>
      <Layout currentPage={currentPage} onNavigate={setCurrentPage}>
        {renderPage()}
      </Layout>
      <ProfileSetup open={showProfileSetup} />
      <Toaster />
    </>
  );
}
