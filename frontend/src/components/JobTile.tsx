import React from "react";
import { Bookmark, BriefcaseBusiness, Clock3, MapPin, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Job } from "../types";

interface JobTileProps {
  job: Job;
  onToggleSaved: (job: Job) => void;
  busy?: boolean;
  savedMode?: boolean;
}

export const salaryLabel = (job: Job): string => {
  if (job.salaryMin == null && job.salaryMax == null) return "Salary not listed";
  const currency = job.salaryCurrency || "USD";
  const formatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
  const min = job.salaryMin == null ? "" : formatter.format(job.salaryMin);
  const max = job.salaryMax == null ? "" : formatter.format(job.salaryMax);
  const range = min && max ? `${min}–${max}` : min || max;
  return `${currency} ${range}`;
};

const dateLabel = (value: string): string => {
  if (!value) return "Recently posted";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recently posted" : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export const JobTile: React.FC<JobTileProps> = ({ job, onToggleSaved, busy = false, savedMode = false }) => (
  <article className="job-tile">
    <div className="job-tile-topline">
      <div className="job-company-mark">
        {job.companyLogo ? (
          <img src={job.companyLogo} alt="" onError={(event) => { event.currentTarget.style.display = "none"; }} />
        ) : (
          <span>{(job.company || "J").charAt(0).toUpperCase()}</span>
        )}
      </div>
      <div className="job-tile-company">
        <span>{job.company || "Company not specified"}</span>
        <small>{job.provider === "remotive" ? "Remotive" : job.provider}</small>
      </div>
      <button
        className={`save-job-button${job.isSaved ? " is-saved" : ""}`}
        type="button"
        aria-label={job.isSaved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
        aria-pressed={job.isSaved}
        disabled={busy}
        onClick={() => onToggleSaved(job)}
      >
        <Bookmark size={18} fill={job.isSaved ? "currentColor" : "none"} />
      </button>
    </div>
    <Link className="job-tile-title-link" to={`/jobs/${job._id}`}>
      <h2>{job.title}</h2>
    </Link>
    <div className="job-tile-meta">
      <span><MapPin size={14} />{job.location || "Location not listed"}</span>
      {job.employmentType && <span><BriefcaseBusiness size={14} />{job.employmentType.replace(/_/g, " ")}</span>}
      <span><Clock3 size={14} />{dateLabel(job.postedAt)}</span>
    </div>
    <div className="job-tile-bottomline">
      <div>
        <strong className={job.salaryMin != null || job.salaryMax != null ? "salary-listed" : ""}>{salaryLabel(job)}</strong>
        {job.matchScore > 0 && <span className="job-match-pill"><Sparkles size={12} />{job.matchScore}% match</span>}
        {savedMode && job.savedAt && <span className="saved-date">Saved {dateLabel(job.savedAt)}</span>}
      </div>
      <div className="job-tile-actions">
        {savedMode && <button className="text-button remove-saved-button" type="button" disabled={busy} onClick={() => onToggleSaved(job)}>Remove</button>}
        <Link className="button button-outline button-small" to={`/jobs/${job._id}`}>View details</Link>
      </div>
    </div>
  </article>
);
