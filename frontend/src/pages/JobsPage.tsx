import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Job, Settings } from "../types";
import { JobStatus } from "../constants/status";
import {
  getJobs,
  getJobStats,
  getSettings,
  updateJobStatus,
  updateJobApplication,
  deleteJob,
  triggerSync,
  getSyncHistory,
  SyncHistoryEntry,
} from "../api/client";
import { SkillsSection } from "../components/SkillsSection";
import { JobCard } from "../components/JobCard";
import { SearchBar } from "../components/SearchBar";
import { StatusFilter } from "../components/StatusFilter";

export const JobsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialValue = (key: string) => searchParams.get(key) || "";
  const [jobs, setJobs] = useState<Job[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [syncHistory, setSyncHistory] = useState<SyncHistoryEntry[]>([]);
  const [stats, setStats] = useState<Record<JobStatus, number> | undefined>(undefined);
  const [settings, setSettings] = useState<Settings | null>(null);

  // Filters & Sorting state
  const [selectedStatus, setSelectedStatus] = useState<string>(() => initialValue("status"));
  const [searchQuery, setSearchQuery] = useState<string>(() => initialValue("search"));
  const [activeSkillFilter, setActiveSkillFilter] = useState<string>(() => initialValue("skill"));
  const [sortBy, setSortBy] = useState<"recommended" | "newest">(() => initialValue("sort") === "newest" ? "newest" : "recommended");
  const [locationFilter, setLocationFilter] = useState(() => initialValue("location"));
  const [employmentFilter, setEmploymentFilter] = useState(() => initialValue("employmentType"));
  const [remoteOnly, setRemoteOnly] = useState(() => initialValue("remote") === "true");
  const [seniorityFilter, setSeniorityFilter] = useState(() => initialValue("seniority"));
  const [minimumSalary, setMinimumSalary] = useState(() => initialValue("salaryMin"));
  const [page, setPage] = useState(() => Math.max(1, Number(initialValue("page")) || 1));
  const [debouncedSearch, setDebouncedSearch] = useState(() => initialValue("search"));
  const previousFilterKey = useRef<string | null>(null);
  const lastWrittenQuery = useRef<string | null>(null);

  // UI state
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [syncLoading, setSyncLoading] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [isUpdatingRecs, setIsUpdatingRecs] = useState<boolean>(false);

  useEffect(() => {
    const currentQuery = searchParams.toString();
    if (lastWrittenQuery.current === currentQuery) {
      lastWrittenQuery.current = null;
      return;
    }
    setSelectedStatus(searchParams.get("status") || "");
    setSearchQuery(searchParams.get("search") || "");
    setActiveSkillFilter(searchParams.get("skill") || "");
    setSortBy(searchParams.get("sort") === "newest" ? "newest" : "recommended");
    setLocationFilter(searchParams.get("location") || "");
    setEmploymentFilter(searchParams.get("employmentType") || "");
    setRemoteOnly(searchParams.get("remote") === "true");
    setSeniorityFilter(searchParams.get("seniority") || "");
    setMinimumSalary(searchParams.get("salaryMin") || "");
    setPage(Math.max(1, Number(searchParams.get("page")) || 1));
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const filterKey = JSON.stringify([
    selectedStatus, searchQuery, activeSkillFilter, sortBy, locationFilter,
    employmentFilter, remoteOnly, seniorityFilter, minimumSalary,
  ]);
  useEffect(() => {
    if (previousFilterKey.current !== null && previousFilterKey.current !== filterKey) setPage(1);
    previousFilterKey.current = filterKey;
  }, [filterKey]);

  useEffect(() => {
    const next = new URLSearchParams();
    const values: Record<string, string> = {
      status: selectedStatus,
      search: searchQuery.trim(),
      skill: activeSkillFilter,
      sort: sortBy,
      location: locationFilter.trim(),
      employmentType: employmentFilter,
      remote: remoteOnly ? "true" : "",
      seniority: seniorityFilter,
      salaryMin: minimumSalary,
      page: page > 1 ? String(page) : "",
    };
    Object.entries(values).forEach(([key, value]) => {
      if (value) next.set(key, value);
    });
    if (next.toString() === searchParams.toString()) return;
    lastWrittenQuery.current = next.toString();
    setSearchParams(next, { replace: true });
  }, [
    selectedStatus, searchQuery, activeSkillFilter, sortBy, locationFilter, employmentFilter,
    remoteOnly, seniorityFilter, minimumSalary, page, searchParams, setSearchParams,
  ]);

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
        if (debouncedSearch) params.search = debouncedSearch;
        if (activeSkillFilter.trim()) params.skill = activeSkillFilter.trim();
        if (locationFilter.trim()) params.location = locationFilter.trim();
        if (employmentFilter) params.employmentType = employmentFilter;
        if (remoteOnly) params.remote = true;
        if (seniorityFilter) params.seniority = seniorityFilter;
        if (minimumSalary && Number.isFinite(Number(minimumSalary))) params.salaryMin = Number(minimumSalary);
        params.page = page;

        const [jobsResult, statsData, history] = await Promise.all([
          getJobs(params),
          getJobStats(),
          getSyncHistory(),
        ]);

        setJobs(jobsResult.jobs);
        setPagination(jobsResult.pagination);
        setStats(statsData);
        setSyncHistory(history);
      } catch (err: any) {
        setError(err.message || "Failed to load jobs");
      } finally {
        if (showLoadingSpinner) setLoading(false);
      }
    },
    [sortBy, selectedStatus, debouncedSearch, activeSkillFilter, locationFilter, employmentFilter, remoteOnly, seniorityFilter, minimumSalary, page]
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
      prev.map((j) => (j._id === jobId ? updated : j))
    );
    // Refresh stats count
    try {
      const newStats = await getJobStats();
      setStats(newStats);
    } catch {
      // Ignore stats refresh failure
    }
  };

  const handleApplicationUpdate = async (
    jobId: string,
    payload: Parameters<typeof updateJobApplication>[1]
  ) => {
    const updated = await updateJobApplication(jobId, payload);
    setJobs((previous) => previous.map((job) => job._id === jobId ? updated : job));
    return updated;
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
      const result = await triggerSync();
      if (!result.started) {
        setSyncMessage("A job sync is already running. Refresh the listings in a moment.");
        return;
      }
      const providers = result.providersUpdated.join(", ");
      const skipped = result.providersSkipped.length
        ? ` (${result.providersSkipped.join(", ")} skipped due to provider refresh limits)`
        : "";
      setSyncMessage(
        result.processed
          ? `Refreshed ${result.processed} listings${providers ? ` from ${providers}` : ""}${skipped}.`
          : `No current listings were returned${providers ? ` by ${providers}` : ""}${skipped}.`
      );
      setTimeout(() => setSyncMessage(null), 6000);
      await fetchJobsData(false);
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

      <div className="search-facets">
        <input
          aria-label="Filter by location"
          className="facet-input"
          placeholder="Location"
          value={locationFilter}
          onChange={(event) => setLocationFilter(event.target.value)}
        />
        <select aria-label="Employment type" className="facet-input" value={employmentFilter} onChange={(event) => setEmploymentFilter(event.target.value)}>
          <option value="">Any employment type</option>
          <option value="full_time">Full-time</option>
          <option value="part_time">Part-time</option>
          <option value="contract">Contract</option>
          <option value="internship">Internship</option>
        </select>
        <select aria-label="Senioritiy" className="facet-input" value={seniorityFilter} onChange={(event) => setSeniorityFilter(event.target.value)}>
          <option value="">Any seniority</option>
          <option value="entry">Entry</option>
          <option value="mid">Mid-level</option>
          <option value="senior">Senior</option>
          <option value="lead">Lead</option>
        </select>
        <input
          aria-label="Minimum salary"
          className="facet-input"
          type="number"
          min="0"
          placeholder="Minimum salary"
          value={minimumSalary}
          onChange={(event) => setMinimumSalary(event.target.value)}
        />
        <label className="facet-checkbox">
          <input type="checkbox" checked={remoteOnly} onChange={(event) => setRemoteOnly(event.target.checked)} />
          Remote only
        </label>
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

      {syncHistory.length > 0 && (
        <details className="sync-history">
          <summary>Recent provider sync activity</summary>
          <ul>
            {syncHistory.slice(0, 5).map((run) => (
              <li key={run._id}>
                <time dateTime={run.startedAt}>{new Date(run.startedAt).toLocaleString()}</time>
                <span>{run.provider}</span>
                <span>{run.listingsProcessed} of {run.listingsFound} listings processed</span>
                <strong className={run.success ? "sync-history-success" : "sync-history-failure"}>
                  {run.success ? "Completed" : "Failed"}
                </strong>
                {run.error && <span>{run.error}</span>}
              </li>
            ))}
          </ul>
        </details>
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
              {searchQuery || selectedStatus || activeSkillFilter || locationFilter || employmentFilter || remoteOnly || seniorityFilter || minimumSalary
                ? "No jobs match your current search and filter criteria. Try resetting filters."
                : "No job listings saved yet. Sync now to fetch fresh postings, or wait for the scheduled refresh."}
            </p>
            {(searchQuery || selectedStatus || activeSkillFilter || locationFilter || employmentFilter || remoteOnly || seniorityFilter || minimumSalary) ? (
              <button
                type="button"
                className="reset-filters-btn"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("");
                  setActiveSkillFilter("");
                  setLocationFilter("");
                  setEmploymentFilter("");
                  setRemoteOnly(false);
                  setSeniorityFilter("");
                  setMinimumSalary("");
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
          <>
            <div className="jobs-grid">
              {jobs.map((job) => (
                <JobCard
                  key={job._id}
                  job={job}
                  onStatusChange={handleStatusChange}
                  onApplicationUpdate={handleApplicationUpdate}
                  onSkillClick={(skill) => setActiveSkillFilter(skill)}
                  onDelete={handleDeleteJob}
                />
              ))}
            </div>
            <nav className="jobs-pagination" aria-label="Job result pages">
              <span>{pagination.total} listings · Page {pagination.page} of {Math.max(1, pagination.pages)}</span>
              <div>
                <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Previous</button>
                <button type="button" disabled={page >= pagination.pages || loading} onClick={() => setPage((current) => current + 1)}>Next</button>
              </div>
            </nav>
          </>
        )}
      </main>
    </div>
  );
};
