import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { JobsPage } from "./pages/JobsPage";
import { TrackerPage } from "./pages/TrackerPage";
import { SettingsPage } from "./pages/SettingsPage";

export const App: React.FC = () => {
  return (
    <div className="app-layout">
      <Navbar />
      <main className="app-main-content">
        <Routes>
          <Route path="/" element={<JobsPage />} />
          <Route path="/tracker" element={<TrackerPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="app-footer">
        <div className="footer-content">
          <p>Job Application Tracker · LinkedIn Scraper & Skills Matching</p>
          <p className="footer-subtitle">Running locally on port 5173 / backend 4000</p>
        </div>
      </footer>
    </div>
  );
};

export default App;
