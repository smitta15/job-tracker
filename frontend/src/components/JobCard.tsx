import React, { useState } from "react";
import { Job } from "../types";
import { JOB_STATUSES, JobStatus, STATUS_LABELS } from "../constants/status";
import { StatusBadge } from "./StatusBadge";
import { SkillChip } from "./SkillChip";
import { uploadJobDocument } from "../api/client";

interface JobCardProps {
  job: Job;
  onStatusChange: (jobId: string, newStatus: JobStatus) => Promise<void>;
  onApplicationUpdate?: (
    jobId: string,
    payload: {
      notes?: string;
      appliedAt?: string | null;
      deadline?: string | null;
      followUpAt?: string | null;
      contactName?: string;
      contactEmail?: string;
      interviewAt?: string | null;
      resumeName?: string;
      resumeUrl?: string;
      coverLetterName?: string;
      coverLetterUrl?: string;
    }
  ) => Promise<Job>;
  onSkillClick?: (skill: string) => void;
  onDelete?: (jobId: string) => Promise<void>;
  compact?: boolean;
}

export const JobCard: React.FC<JobCardProps> = ({
  job,
  onStatusChange,
  onApplicationUpdate,
  onSkillClick,
  onDelete,
  compact = false,
}) => {
  const [currentStatus, setCurrentStatus] = useState<JobStatus>(job.status);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [notes, setNotes] = useState(job.notes || "");
  const [applicationDate, setApplicationDate] = useState(job.appliedAt?.slice(0, 10) || "");
  const [isSavingApplication, setIsSavingApplication] = useState(false);
  const [deadline, setDeadline] = useState(job.deadline?.slice(0, 10) || "");
  const [followUpAt, setFollowUpAt] = useState(job.followUpAt?.slice(0, 10) || "");
  const [contactName, setContactName] = useState(job.contactName || "");
  const [contactEmail, setContactEmail] = useState(job.contactEmail || "");
  const [interviewAt, setInterviewAt] = useState(job.interviewAt?.slice(0, 16) || "");
  const [resumeName, setResumeName] = useState(job.resumeName || "");
  const [resumeUrl, setResumeUrl] = useState(job.resumeUrl || "");
  const [coverLetterName, setCoverLetterName] = useState(job.coverLetterName || "");
  const [coverLetterUrl, setCoverLetterUrl] = useState(job.coverLetterUrl || "");
  const [uploadingDocument, setUploadingDocument] = useState<"resume" | "coverLetter" | null>(null);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  // Sync state if job prop status changed externally
  React.useEffect(() => {
    setCurrentStatus(job.status);
  }, [job.status]);

  React.useEffect(() => {
    setNotes(job.notes || "");
    setApplicationDate(job.appliedAt?.slice(0, 10) || "");
    setDeadline(job.deadline?.slice(0, 10) || "");
    setFollowUpAt(job.followUpAt?.slice(0, 10) || "");
    setContactName(job.contactName || "");
    setContactEmail(job.contactEmail || "");
    setInterviewAt(job.interviewAt?.slice(0, 16) || "");
    setResumeName(job.resumeName || "");
    setResumeUrl(job.resumeUrl || "");
    setCoverLetterName(job.coverLetterName || "");
    setCoverLetterUrl(job.coverLetterUrl || "");
  }, [job.notes, job.appliedAt, job.deadline, job.followUpAt, job.contactName, job.contactEmail, job.interviewAt, job.resumeName, job.resumeUrl, job.coverLetterName, job.coverLetterUrl]);

  const handleSaveApplication = async () => {
    if (!onApplicationUpdate) return;
    setIsSavingApplication(true);
    setStatusError(null);
    try {
      await onApplicationUpdate(job._id, {
        notes,
        appliedAt: applicationDate ? `${applicationDate}T12:00:00.000Z` : null,
        deadline: deadline ? `${deadline}T12:00:00.000Z` : null,
        followUpAt: followUpAt ? `${followUpAt}T12:00:00.000Z` : null,
        contactName,
        contactEmail,
        interviewAt: interviewAt ? new Date(interviewAt).toISOString() : null,
        resumeName,
        resumeUrl,
        coverLetterName,
        coverLetterUrl,
      });
    } catch (err: any) {
      setStatusError(err.message || "Failed to save application details");
    } finally {
      setIsSavingApplication(false);
    }
  };

  const handleDocumentUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
    documentType: "resume" | "coverLetter"
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingDocument(documentType);
    setStatusError(null);
    try {
      const document = await uploadJobDocument(job._id, file);
      if (documentType === "resume") {
        setResumeName(document.name);
        setResumeUrl(document.downloadUrl);
      } else {
        setCoverLetterName(document.name);
        setCoverLetterUrl(document.downloadUrl);
      }
    } catch (err: any) {
      setStatusError(err.message || "Failed to upload document");
    } finally {
      setUploadingDocument(null);
      event.target.value = "";
    }
  };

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

          {job.jobUrl ? (
            <a href={job.jobUrl} target="_blank" rel="noopener noreferrer" className="compact-apply-link" title={`Open original ${job.provider} posting`}>
              ↗
            </a>
          ) : <span className="compact-apply-unavailable">Posting unavailable</span>}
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

      {/* Description Preview + Read More / Read Less */}
      {job.description && (() => {
        const previewLimit = 220;
        const isLong = job.description.length > previewLimit;
        const previewText = isLong
          ? `${job.description.slice(0, previewLimit).trimEnd()}…`
          : job.description;
        return (
          <div className="job-description-details">
            <p className="job-description-snippet">
              {isDescriptionExpanded || !isLong ? job.description : previewText}
            </p>
            {isLong && (
              <button
                type="button"
                className="job-description-toggle"
                onClick={() => setIsDescriptionExpanded((expanded) => !expanded)}
                aria-expanded={isDescriptionExpanded}
              >
                {isDescriptionExpanded ? "Read Less" : "Read More"}
              </button>
            )}
          </div>
        );
      })()}

      <div className="job-source-meta">
        <span>Source: {job.provider === "remotive" ? "Remotive" : job.provider}</span>
        {!job.isActive && <span className="listing-inactive">Listing may have expired or is no longer available</span>}
      </div>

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

      {onApplicationUpdate && (
        <details className="application-details">
          <summary>Application notes and history</summary>
          <div className="application-detail-fields">
            <label>
              Application date
              <input
                type="date"
                value={applicationDate}
                onChange={(event) => setApplicationDate(event.target.value)}
                disabled={isSavingApplication}
              />
            </label>
            <label>
              Notes
              <textarea
                value={notes}
                maxLength={5000}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Add interview notes, follow-ups, or reminders..."
                disabled={isSavingApplication}
              />
            </label>
            <div className="application-detail-grid">
              <label>Deadline<input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} /></label>
              <label>Follow-up<input type="date" value={followUpAt} onChange={(event) => setFollowUpAt(event.target.value)} /></label>
              <label>Interview<input type="datetime-local" value={interviewAt} onChange={(event) => setInterviewAt(event.target.value)} /></label>
              <label>Contact name<input value={contactName} maxLength={120} onChange={(event) => setContactName(event.target.value)} /></label>
              <label>Contact email<input type="email" value={contactEmail} maxLength={160} onChange={(event) => setContactEmail(event.target.value)} /></label>
              <label>Resume name<input value={resumeName} maxLength={120} onChange={(event) => setResumeName(event.target.value)} /></label>
              <label>
                Resume URL
                <input type="url" value={resumeUrl.startsWith("/api/") ? "" : resumeUrl} onChange={(event) => setResumeUrl(event.target.value)} />
                {resumeUrl.startsWith("/api/") && <a href={resumeUrl} target="_blank" rel="noopener noreferrer">Open uploaded resume</a>}
                <input type="file" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg" aria-label="Upload resume" disabled={uploadingDocument !== null} onChange={(event) => handleDocumentUpload(event, "resume")} />
                {uploadingDocument === "resume" && <span>Uploading resume…</span>}
              </label>
              <label>Cover letter name<input value={coverLetterName} maxLength={120} onChange={(event) => setCoverLetterName(event.target.value)} /></label>
              <label>
                Cover letter URL
                <input type="url" value={coverLetterUrl.startsWith("/api/") ? "" : coverLetterUrl} onChange={(event) => setCoverLetterUrl(event.target.value)} />
                {coverLetterUrl.startsWith("/api/") && <a href={coverLetterUrl} target="_blank" rel="noopener noreferrer">Open uploaded cover letter</a>}
                <input type="file" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg" aria-label="Upload cover letter" disabled={uploadingDocument !== null} onChange={(event) => handleDocumentUpload(event, "coverLetter")} />
                {uploadingDocument === "coverLetter" && <span>Uploading cover letter…</span>}
              </label>
            </div>
            <button type="button" onClick={handleSaveApplication} disabled={isSavingApplication}>
              {isSavingApplication ? "Saving..." : "Save application details"}
            </button>
          </div>
          {job.statusHistory.length > 0 && (
            <ol className="application-history">
              {[...job.statusHistory].reverse().map((entry, index) => (
                <li key={`${entry.changedAt}-${index}`}>
                  <strong>{STATUS_LABELS[entry.status]}</strong>
                  <time dateTime={entry.changedAt}>{new Date(entry.changedAt).toLocaleString()}</time>
                  {entry.note && <span>{entry.note}</span>}
                </li>
              ))}
            </ol>
          )}
        </details>
      )}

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

          {job.externalApplicationUrl && (
            <a href={job.externalApplicationUrl} target="_blank" rel="noopener noreferrer" className="apply-job-btn">
              Apply ↗
            </a>
          )}
          {job.jobUrl ? (
            <a href={job.jobUrl} target="_blank" rel="noopener noreferrer" className="original-posting-link">
              {job.externalApplicationUrl ? "Apply" : "View original posting"} ↗
            </a>
          ) : (
            <span className="application-link-unavailable">Original posting URL unavailable</span>
          )}
        </div>
      </div>
      <p className="application-link-disclaimer">
        {job.externalApplicationUrl
          ? "The Apply button uses the application link supplied by the provider."
          : "Direct application URL not supplied; use the original posting to check application instructions."}
      </p>
    </div>
  );
};
