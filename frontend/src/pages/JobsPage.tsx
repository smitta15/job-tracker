import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Job, Settings } from "../types";
import { JobStatus } from "../constants/status";
import {
  getJobs,
  getJobStats,
  getSettings,
  updateJobStatus,
  deleteJob,
  triggerSync,
} from "../api/client";
import { SkillsSection } from "../components/SkillsSection";
import { JobCard } from "../components/JobCard";
import { SearchBar } from "../components/SearchBar";
import { StatusFilter } from "../components/StatusFilter";

export const JobsPage: React.FC = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [stats, setStats] = useState<Record<JobStatus, number> | undefined>(undefined);
  const [settings, setSettings] = useState<Settings | null>(null);

  // Filters & Sorting state
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeSkillFilter, setActiveSkillFilter] = useState<string>("");
  const [sortBy, setSortBy] = useState<"recommended" | "newest">("recommended");

  // UI state
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [syncLoading, setSyncLoading] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [isUpdatingRecs, setIsUpdatingRecs] = useState<boolean>(false);

  // Load settings
  const loadSettingsData = useCallback(async () => {
    try {
      const data = await getSettings();
      setSettings(data);
    } catch (err: any) {
      console.warn("Failed to load settings header:", err.message);
    }
  }, []);

  // Fetch jobs
  const fetchJobsData = useCallback(
    async (showLoadingSpinner = true) => {
      try {
        if (showLoadingSpinner) setLoading(true);
        setError(null);

        const params: any = {
          sort: sortBy,
        };
        if (selectedStatus) params.status = selectedStatus;
        if (searchQuery.trim()) params.search = searchQuery.trim();
        if (activeSkillFilter.trim()) params.skill = activeSkillFilter.trim();

        const [jobsList, statsData] = await Promise.all([
          getJobs(params),
          getJobStats(),
        ]);

        setJobs(jobsList);
        setStats(statsData);
      } catch (err: any) {
        setError(err.message || "Failed to load jobs");
      } finally {
        if (showLoadingSpinner) setLoading(false);
      }
    },
    [sortBy, selectedStatus, searchQuery, activeSkillFilter]
  );

  useEffect(() => {
    loadSettingsData();
  }, [loadSettingsData]);

  useEffect(() => {
    fetchJobsData();
  }, [fetchJobsData]);

  // Handler when skills are updated in SkillsSection
  const handleSkillsUpdated = async () => {
    setIsUpdatingRecs(true);
    try {
      await fetchJobsData(false);
    } finally {
      setIsUpdatingRecs(false);
    }
  };

  // Status change handler
  const handleStatusChange = async (jobId: string, newStatus: JobStatus) => {
    const updated = await updateJobStatus(jobId, newStatus);
    // Update local jobs array
    setJobs((prev) =>
      prev.map((j) => (j._id === jobId ? { ...j, status: updated.status } : j))
    );
    // Refresh stats count
    try {
      const newStats = await getJobStats();
      setStats(newStats);
    } catch {
      // Ignore stats refresh failure
    }
  };

  // Delete job handler
  const handleDeleteJob = async (jobId: string) => {
    await deleteJob(jobId);
    setJobs((prev) => prev.filter((j) => j._id !== jobId));
    try {
      const newStats = await getJobStats();
      setStats(newStats);
    } catch {
      // Ignore stats refresh failure
    }
  };

  // Manual sync trigger
  const handleTriggerSync = async () => {
    try {
      setSyncLoading(true);
      setSyncMessage(null);
      await triggerSync();
      setSyncMessage("Sync started in background! New postings will appear shortly.");
      setTimeout(() => setSyncMessage(null), 6000);
      // Refetch after a few seconds
      setTimeout(() => {
        fetchJobsData(false);
      }, 3000);
    } catch (err: any) {
      setSyncMessage(`Sync failed: ${err.message}`);
    } finally {
      setSyncLoading(false);
    }
  };

  return (
    <div className="page-container jobs-page">
      {/* Tracking Header Bar */}
      <div className="tracking-header-banner">
        <div className="tracking-info">
          <span className="tracking-label">Tracking:</span>
          <span className="tracking-value">
            {settings?.role || "Full Stack Developer"} · {settings?.location || "India"}
          </span>
        </div>
        <div className="tracking-actions">
          <button
            type="button"
            className="sync-now-btn"
            onClick={handleTriggerSync}
            disabled={syncLoading}
          >
            {syncLoading ? "⏳ Syncing..." : "🔄 Sync Now"}
          </button>
          <Link to="/settings" className="change-role-link">
            ⚙️ Change Role / Location
          </Link>
        </div>
      </div>

      {syncMessage && (
        <div className="sync-notification-banner">
          <span>ℹ️ {syncMessage}</span>
          <button
            type="button"
            className="dismiss-banner-btn"
            onClick={() => setSyncMessage(null)}
          >
            ✕
          </button>
        </div>
      )}

      {/* Skills Section Component (reused & collapsible) */}
      <SkillsSection
        onSkillsUpdated={handleSkillsUpdated}
        isUpdatingRecommendations={isUpdatingRecs}
      />

      {/* Search & Filter Toolbar */}
      <div className="jobs-toolbar">
        <div className="toolbar-top-row">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            onClear={() => setSearchQuery("")}
          />

          <div className="sort-toggle-container">
            <span className="sort-label">Sort by:</span>
            <div className="sort-buttons">
              <button
                type="button"
                className={`sort-btn ${sortBy === "recommended" ? "active" : ""}`}
                onClick={() => setSortBy("recommended")}
              >
                ⭐ Recommended
              </button>
              <button
                type="button"
                className={`sort-btn ${sortBy === "newest" ? "active" : ""}`}
                onClick={() => setSortBy("newest")}
              >
                🕒 Newest
              </button>
            </div>
          </div>
        </div>

        {/* Active Skill Filter Pill if selected */}
        {activeSkillFilter && (
          <div className="active-skill-filter-bar">
            <span>Filtering by skill: <strong>{activeSkillFilter}</strong></span>
            <button
              type="button"
              className="clear-skill-filter-btn"
              onClick={() => setActiveSkillFilter("")}
            >
              Clear filter ✕
            </button>
          </div>
        )}

        {/* Status Filter Buttons */}
        <StatusFilter
          selectedStatus={selectedStatus}
          counts={stats}
          onSelectStatus={setSelectedStatus}
        />
      </div>

      {/* Main Jobs Listing Content */}
      <main className="jobs-content">
        {loading ? (
          <div className="state-container loading-state">
            <div className="loading-spinner"></div>
            <p>Loading job postings and computing match scores...</p>
          </div>
        ) : error ? (
          <div className="state-container error-state">
            <span className="state-icon">⚠️</span>
            <h3>Failed to load jobs</h3>
            <p className="state-error-message">{error}</p>
            <button
              type="button"
              className="retry-btn"
              onClick={() => fetchJobsData(true)}
            >
              🔄 Retry
            </button>
          </div>
        ) : jobs.length === 0 ? (
          <div className="state-container empty-state">
            <span className="state-icon">💼</span>
            <h3>No jobs found</h3>
            <p>
              {searchQuery || selectedStatus || activeSkillFilter
                ? "No jobs match your current search and filter criteria. Try resetting filters."
                : "No jobs saved yet — the scraper runs automatically every 1 hour, or click 'Sync Now' to fetch jobs immediately."}
            </p>
            {(searchQuery || selectedStatus || activeSkillFilter) ? (
              <button
                type="button"
                className="reset-filters-btn"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("");
                  setActiveSkillFilter("");
                }}
              >
                Clear All Filters
              </button>
            ) : (
              <button
                type="button"
                className="sync-now-btn"
                onClick={handleTriggerSync}
                disabled={syncLoading}
              >
                {syncLoading ? "⏳ Syncing..." : "🔄 Sync Now"}
              </button>
            )}
          </div>
        ) : (
          <div className="jobs-grid">
            {jobs.map((job) => (
              <JobCard
                key={job._id}
                job={job}
                onStatusChange={handleStatusChange}
                onSkillClick={(skill) => setActiveSkillFilter(skill)}
                onDelete={handleDeleteJob}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
