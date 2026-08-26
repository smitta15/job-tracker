import React, { useState } from "react";
import { Job } from "../types";
import { JOB_STATUSES, JobStatus, STATUS_LABELS } from "../constants/status";
import { StatusBadge } from "./StatusBadge";
import { SkillChip } from "./SkillChip";

interface JobCardProps {
  job: Job;
  onStatusChange: (jobId: string, newStatus: JobStatus) => Promise<void>;
  onSkillClick?: (skill: string) => void;
  onDelete?: (jobId: string) => Promise<void>;
  compact?: boolean;
}

export const JobCard: React.FC<JobCardProps> = ({
  job,
  onStatusChange,
  onSkillClick,
  onDelete,
  compact = false,
}) => {
  const [currentStatus, setCurrentStatus] = useState<JobStatus>(job.status);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Sync state if job prop status changed externally
  React.useEffect(() => {
    setCurrentStatus(job.status);
  }, [job.status]);

  const handleStatusSelect = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newStatus = e.target.value as JobStatus;
    if (newStatus === currentStatus) return;

    const previousStatus = currentStatus;
    setCurrentStatus(newStatus);
    setIsUpdatingStatus(true);
    setStatusError(null);

    try {
      await onStatusChange(job._id, newStatus);
    } catch (err: any) {
      // Rollback on failure
      setCurrentStatus(previousStatus);
      setStatusError(err.message || "Failed to update status");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    if (window.confirm(`Are you sure you want to delete "${job.title}" at ${job.company}?`)) {
      setIsDeleting(true);
      try {
        await onDelete(job._id);
      } catch (err: any) {
        setStatusError(err.message || "Failed to delete job");
        setIsDeleting(false);
      }
    }
  };

  // Match score color banding
  const getScoreColor = (score: number) => {
    if (score >= 75) return "#16a34a"; // Green
    if (score >= 50) return "#d97706"; // Amber
    return "#64748b"; // Grey
  };

  const scoreColor = getScoreColor(job.matchScore || 0);

  // Skills capping (max 6 visible)
  const maxVisibleSkills = 6;
  const visibleMatched = (job.matchedSkills || []).slice(0, maxVisibleSkills);
  const remainingMatchedCount = (job.matchedSkills || []).length - visibleMatched.length;

  const visibleMissing = (job.missingSkills || []).slice(0, Math.max(0, maxVisibleSkills - visibleMatched.length));
  const remainingMissingCount =
    (job.missingSkills || []).length - visibleMissing.length;

  // Format posted date
  const formatPostedDate = (dateStr: string) => {
    if (!dateStr) return "Recently";
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays <= 0) return "Today";
      if (diffDays === 1) return "1 day ago";
      return `${diffDays} days ago`;
    } catch {
      return dateStr;
    }
  };

  if (compact) {
    // Compact Card for Kanban board on TrackerPage
    return (
      <div className="compact-job-card">
        <div className="compact-card-header">
          <span className="compact-company" title={job.company}>
            {job.company}
          </span>
          <span
            className="compact-score"
            style={{ backgroundColor: scoreColor }}
            title={`Match score: ${job.matchScore}%`}
          >
            {job.matchScore}%
          </span>
        </div>

        <h4 className="compact-title" title={job.title}>
          {job.title}
        </h4>

        <div className="compact-meta">
          <span className="compact-location">📍 {job.location || "Remote"}</span>
          <span className="compact-posted">🕒 {formatPostedDate(job.postedAt)}</span>
        </div>

        {statusError && <div className="card-error-text">⚠️ {statusError}</div>}

        <div className="compact-footer">
          <select
            className="compact-status-select"
            value={currentStatus}
            disabled={isUpdatingStatus || isDeleting}
            onChange={handleStatusSelect}
            aria-label="Change status"
          >
            {JOB_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>

          <a
            href={job.externalApplicationUrl || job.jobUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="compact-apply-link"
            title="Open on LinkedIn"
          >
            ↗
          </a>
        </div>
      </div>
    );
  }

  // Full JobCard for JobsPage
  return (
    <div className="job-card">
      <div className="job-card-top">
        <div className="job-card-identity">
          {job.companyLogo ? (
            <img
              src={job.companyLogo}
              alt={`${job.company} logo`}
              className="company-logo"
              onError={(e) => {
                // Fallback to placeholder avatar if image fails to load
                (e.target as HTMLElement).style.display = "none";
              }}
            />
          ) : (
            <div className="company-logo-placeholder">
              {(job.company || "J").charAt(0).toUpperCase()}
            </div>
          )}

          <div className="job-title-company">
            <h3 className="job-title">{job.title}</h3>
            <div className="job-company-location">
              <span className="job-company">{job.company}</span>
              <span className="job-dot">·</span>
              <span className="job-location">📍 {job.location || "Location not specified"}</span>
              <span className="job-dot">·</span>
              <span className="job-posted">🕒 {formatPostedDate(job.postedAt)}</span>
            </div>
          </div>
        </div>

        {/* Match Score Ring / Badge */}
        <div
          className="match-score-badge"
          style={{ borderColor: scoreColor }}
          title={`Match Score: ${job.matchScore}% (Role: ${job.roleScore}%, Skills: ${job.skillScore}%)`}
        >
          <span className="score-percent" style={{ color: scoreColor }}>
            {job.matchScore}%
          </span>
          <span className="score-label">MATCH</span>
        </div>
      </div>

      {/* Description Snippet */}
      {job.description && (
        <p className="job-description-snippet">
          {job.description.length > 200
            ? `${job.description.substring(0, 200)}...`
            : job.description}
        </p>
      )}

      {/* Skills breakdown */}
      <div className="job-skills-container">
        {job.matchedSkills && job.matchedSkills.length > 0 && (
          <div className="skills-group matched-group">
            <span className="skills-group-label">Your skills:</span>
            <div className="skills-chips-row">
              {visibleMatched.map((s) => (
                <SkillChip
                  key={s}
                  skill={s}
                  variant="matched"
                  onClick={onSkillClick}
                />
              ))}
              {remainingMatchedCount > 0 && (
                <span className="skills-overflow-tag">
                  +{remainingMatchedCount} more
                </span>
              )}
            </div>
          </div>
        )}

        {job.missingSkills && job.missingSkills.length > 0 && (
          <div className="skills-group missing-group">
            <span className="skills-group-label">Not mentioned:</span>
            <div className="skills-chips-row">
              {visibleMissing.map((s) => (
                <SkillChip key={s} skill={s} variant="missing" />
              ))}
              {remainingMissingCount > 0 && (
                <span className="skills-overflow-tag">
                  +{remainingMissingCount} more
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {statusError && <div className="card-error-text">⚠️ {statusError}</div>}

      {/* Card Action Footer */}
      <div className="job-card-footer">
        <div className="footer-left">
          <StatusBadge status={currentStatus} size="sm" />
          <div className="status-dropdown-wrapper">
            <label htmlFor={`status-select-${job._id}`} className="sr-only">
              Change Status
            </label>
            <select
              id={`status-select-${job._id}`}
              className="status-select"
              value={currentStatus}
              disabled={isUpdatingStatus || isDeleting}
              onChange={handleStatusSelect}
            >
              {JOB_STATUSES.map((status) => (
                <option key={status} value={status}>
                  Move to: {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="footer-right">
          {onDelete && (
            <button
              type="button"
              className="delete-job-btn"
              onClick={handleDelete}
              disabled={isDeleting || isUpdatingStatus}
              title="Delete job from list"
            >
              🗑️
            </button>
          )}

          <a
            href={job.externalApplicationUrl || job.jobUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="apply-linkedin-btn"
          >
            Apply on LinkedIn ↗
          </a>
        </div>
      </div>
    </div>
  );
};
