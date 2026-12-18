import React, { useState, useEffect, useCallback } from "react";
import { Job } from "../types";
import {
  JOB_STATUSES,
  JobStatus,
  STATUS_LABELS,
  STATUS_COLORS,
} from "../constants/status";
import { getJobs, getJobStats, updateJobStatus, updateJobApplication } from "../api/client";
import { JobCard } from "../components/JobCard";

export const TrackerPage: React.FC = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [stats, setStats] = useState<Record<JobStatus, number> | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [jobsData, statsData] = await Promise.all([
        getJobs({ sort: "newest", limit: 100 }),
        getJobStats(),
      ]);
      const remainingPages = await Promise.all(
        Array.from({ length: Math.max(0, jobsData.pagination.pages - 1) }, (_, index) =>
          getJobs({ sort: "newest", limit: 100, page: index + 2 })
        )
      );
      setJobs([...jobsData.jobs, ...remainingPages.flatMap((result) => result.jobs)]);
      setStats(statsData);
    } catch (err: any) {
      setError(err.message || "Failed to load pipeline tracker");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (jobId: string, newStatus: JobStatus) => {
    const updated = await updateJobStatus(jobId, newStatus);
    setJobs((prev) =>
      prev.map((j) => (j._id === jobId ? updated : j))
    );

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

  const totalJobs = jobs.length;
  const appliedCount = jobs.filter((j) => j.status !== "NEW").length;
  const activeInterviews =
    (stats?.INTERVIEW || 0) + (stats?.HR_ROUND || 0) + (stats?.ONLINE_ASSIGNMENT || 0);
  const selectedCount = stats?.SELECTED || 0;

  return (
    <div className="page-container tracker-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Application Status Pipeline</h1>
          <p className="page-subtitle">
            Track and move your job applications through every round of the hiring process.
          </p>
        </div>
      </div>

      {/* Stats Metric Strip */}
      <div className="stats-metric-strip">
        <div className="metric-card">
          <span className="metric-value">{totalJobs}</span>
          <span className="metric-label">Total Saved Jobs</span>
        </div>
        <div className="metric-card">
          <span className="metric-value" style={{ color: "#2563eb" }}>
            {appliedCount}
          </span>
          <span className="metric-label">Applied / In Progress</span>
        </div>
        <div className="metric-card">
          <span className="metric-value" style={{ color: "#ea580c" }}>
            {activeInterviews}
          </span>
          <span className="metric-label">Active Rounds</span>
        </div>
        <div className="metric-card">
          <span className="metric-value" style={{ color: "#16a34a" }}>
            {selectedCount}
          </span>
          <span className="metric-label">Offers / Selected</span>
        </div>
      </div>

      {loading ? (
        <div className="state-container loading-state">
          <div className="loading-spinner"></div>
          <p>Loading application pipeline...</p>
        </div>
      ) : error ? (
        <div className="state-container error-state">
          <span className="state-icon">⚠️</span>
          <h3>Failed to load tracker</h3>
          <p className="state-error-message">{error}</p>
          <button type="button" className="retry-btn" onClick={loadData}>
            🔄 Retry
          </button>
        </div>
      ) : (
        /* Kanban Board Grid */
        <div className="kanban-board-container">
          <div className="kanban-board">
            {JOB_STATUSES.map((status) => {
              const columnJobs = jobs.filter((j) => j.status === status);
              const columnColor = STATUS_COLORS[status];

              return (
                <div key={status} className="kanban-column">
                  <div
                    className="kanban-column-header"
                    style={{ borderTopColor: columnColor }}
                  >
                    <div className="column-title-group">
                      <span
                        className="column-status-indicator"
                        style={{ backgroundColor: columnColor }}
                      />
                      <h3 className="column-title">{STATUS_LABELS[status]}</h3>
                    </div>
                    <span
                      className="column-count-badge"
                      style={{ backgroundColor: `${columnColor}15`, color: columnColor }}
                    >
                      {columnJobs.length}
                    </span>
                  </div>

                  <div className="kanban-cards-container">
                    {columnJobs.length === 0 ? (
                      <div className="kanban-empty-column">
                        <span>No jobs in this stage</span>
                      </div>
                    ) : (
                      columnJobs.map((job) => (
                        <JobCard
                          key={job._id}
                          job={job}
                          compact={true}
                          onStatusChange={handleStatusChange}
                          onApplicationUpdate={handleApplicationUpdate}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
