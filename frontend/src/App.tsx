import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { DashboardLayout } from "./components/DashboardLayout";
import { AuthPage } from "./pages/AuthPage";
import { AuthUser, getCurrentUser, logout } from "./api/client";

const DashboardPage = lazy(() => import("./pages/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const JobDiscoveryPage = lazy(() => import("./pages/JobDiscoveryPage").then((module) => ({ default: module.JobDiscoveryPage })));
const SavedJobsPage = lazy(() => import("./pages/SavedJobsPage").then((module) => ({ default: module.SavedJobsPage })));
const JobDetailsPage = lazy(() => import("./pages/JobDetailsPage").then((module) => ({ default: module.JobDetailsPage })));
const TrackerPage = lazy(() => import("./pages/TrackerPage").then((module) => ({ default: module.TrackerPage })));
const ResumeStudioPage = lazy(() => import("./pages/ResumeStudioPage").then((module) => ({ default: module.ResumeStudioPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((module) => ({ default: module.SettingsPage })));

export const App: React.FC = () => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const checkSession = useCallback(async () => {
    setCheckingSession(true);
    setSessionError(null);
    try {
      setUser(await getCurrentUser());
    } catch (error) {
      setSessionError(error instanceof Error ? error.message : "Could not verify your session");
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const handleLogout = async () => {
    await logout();
    setUser(null);
  };

  if (checkingSession) {
    return <div className="state-container loading-state"><div className="loading-spinner"></div><p>Checking session...</p></div>;
  }
  if (sessionError) {
    return (
      <div className="state-container error-state">
        <h3>Unable to connect</h3>
        <p className="state-error-message">{sessionError}</p>
        <button type="button" className="retry-btn" onClick={checkSession}>Retry</button>
      </div>
    );
  }
  if (!user) return <AuthPage onAuthenticated={setUser} />;

  return (
    <Suspense fallback={<div className="state-container loading-state"><div className="loading-spinner" /><p>Loading workspace…</p></div>}>
      <Routes>
        <Route element={<DashboardLayout user={user} onLogout={handleLogout} />}>
          <Route index element={<DashboardPage />} />
          <Route path="/jobs" element={<JobDiscoveryPage />} />
          <Route path="/jobs/:id" element={<JobDetailsPage />} />
          <Route path="/saved" element={<SavedJobsPage />} />
          <Route path="/applications" element={<TrackerPage />} />
          <Route path="/resume-studio" element={<ResumeStudioPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};

export default App;
