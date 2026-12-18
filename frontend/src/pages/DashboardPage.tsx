import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, Bookmark, BriefcaseBusiness, CalendarDays, CheckCircle2, Clock3, FileText, LucideIcon, Sparkles, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { getJobStats, getJobs, getSettings, setJobSaved } from "../api/client";
import { Job, Settings } from "../types";
import { STATUS_LABELS, JobStatus } from "../constants/status";
import { JobTile } from "../components/JobTile";
import { useWorkspaceUser } from "../components/DashboardLayout";

export const DashboardPage: React.FC = () => {
  const user = useWorkspaceUser();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [stats, setStats] = useState<Record<JobStatus, number> | null>(null);
  const [discovered, setDiscovered] = useState<Job[]>([]);
  const [recentActivity, setRecentActivity] = useState<Job[]>([]);
  const [saved, setSaved] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyJob, setBusyJob] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [jobStats, newJobs, savedJobs, allJobs, profile] = await Promise.all([
        getJobStats(),
        getJobs({ sort: "newest", limit: 4 }),
        getJobs({ saved: true, sort: "newest", limit: 3 }),
        getJobs({ sort: "newest", limit: 100 }),
        getSettings(),
      ]);
      setStats(jobStats);
      setDiscovered(newJobs.jobs);
      setSaved(savedJobs.jobs);
      setRecentActivity(allJobs.jobs);
      setSettings(profile);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load your dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const toggleSaved = async (job: Job) => {
    setBusyJob(job._id);
    try {
      const updated = await setJobSaved(job._id, !job.isSaved);
      setDiscovered((items) => items.map((item) => item._id === job._id ? updated : item));
      setSaved((items) => updated.isSaved
        ? [updated, ...items.filter((item) => item._id !== updated._id)].slice(0, 3)
        : items.filter((item) => item._id !== updated._id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update saved jobs");
    } finally {
      setBusyJob("");
    }
  };

  const applications = stats ? Object.entries(stats).filter(([status]) => status !== "NEW")
    .reduce((sum, [, count]) => sum + count, 0) : 0;
  const active = stats ? (stats.APPLIED || 0) + stats.ONLINE_ASSIGNMENT + stats.INTERVIEW + stats.HR_ROUND : 0;
  const interviews = stats ? stats.INTERVIEW + stats.HR_ROUND : 0;
  const activity = recentActivity
    .filter((job) => job.status !== "NEW")
    .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
    .slice(0, 4);
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <div className="dashboard-page">
      <section className="welcome-panel">
        <div>
          <div className="eyebrow"><Sparkles size={14} /> YOUR CAREER WORKSPACE</div>
          <h1>Good to see you, {firstName}.</h1>
          <p>Small, consistent steps add up. Here’s where your search stands today.</p>
        </div>
        <Link to="/jobs" className="button button-primary"><BriefcaseBusiness size={16} /> Explore jobs</Link>
      </section>

      {error && <div className="inline-alert" role="alert">{error}<button onClick={() => void load()}>Try again</button></div>}

      <section className="dashboard-stats" aria-label="Application statistics">
        <StatCard label="Total applications" value={applications} detail="Across your pipeline" Icon={BriefcaseBusiness} tone="blue" />
        <StatCard label="In progress" value={active} detail="Active applications" Icon={Clock3} tone="violet" />
        <StatCard label="Interviews" value={interviews} detail="Interview & HR rounds" Icon={Video} tone="amber" />
        <StatCard label="Offers" value={stats?.SELECTED || 0} detail="Selected outcomes" Icon={CheckCircle2} tone="green" />
      </section>

      <div className="dashboard-main-grid">
        <section className="panel dashboard-panel">
          <div className="panel-heading">
            <div><h2>Recently discovered</h2><p>Fresh opportunities based on your search preferences.</p></div>
            <Link to="/jobs" className="subtle-link">All jobs <ArrowRight size={15} /></Link>
          </div>
          {loading ? <div className="panel-loading">Finding your latest opportunities…</div> : discovered.length ? (
            <div className="compact-job-list">
              {discovered.slice(0, 3).map((job) => (
                <CompactJob key={job._id} job={job} onToggleSaved={toggleSaved} busy={busyJob === job._id} />
              ))}
            </div>
          ) : <EmptyState title="No job listings yet" text="Sync current provider listings to start exploring opportunities." action={<Link to="/jobs" className="button button-outline button-small">Find jobs</Link>} />}
        </section>

        <section className="panel activity-panel">
          <div className="panel-heading">
            <div><h2>Application activity</h2><p>Your latest pipeline updates.</p></div>
            <Link to="/applications" className="subtle-link">View pipeline <ArrowRight size={15} /></Link>
          </div>
          {loading ? <div className="panel-loading">Loading your activity…</div> : activity.length ? (
            <ol className="activity-list">
              {activity.map((job) => (
                <li key={job._id}>
                  <span className="activity-icon"><CalendarDays size={16} /></span>
                  <span className="activity-copy"><strong>{STATUS_LABELS[job.status]}</strong><span>{job.title} · {job.company}</span></span>
                  <time>{new Date(job.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
                </li>
              ))}
            </ol>
          ) : <EmptyState title="Your activity will appear here" text="Update a job’s status when you apply or hear back." />}
        </section>
      </div>

      <section className="panel saved-preview-panel">
        <div className="panel-heading">
          <div><h2>Saved for later</h2><p>Roles you want to come back to.</p></div>
          <Link to="/saved" className="subtle-link">View saved jobs <ArrowRight size={15} /></Link>
        </div>
        {loading ? <div className="panel-loading">Loading saved jobs…</div> : saved.length ? (
          <div className="dashboard-saved-grid">
            {saved.map((job) => (
              <JobTile key={job._id} job={job} savedMode onToggleSaved={toggleSaved} busy={busyJob === job._id} />
            ))}
          </div>
        ) : <EmptyState title="No saved jobs yet" text="Save interesting roles from Find Jobs and they’ll be waiting here." action={<Link to="/jobs" className="button button-outline button-small">Browse opportunities</Link>} />}
      </section>

      <section className="dashboard-bottom-row">
        <div className="preferences-note"><span className="preferences-note-icon"><Sparkles size={17} /></span><div><strong>Recommendations tuned to you</strong><span>{settings?.role || "Set a target role"} · {settings?.location || "Set your location"}{settings?.skills?.length ? ` · ${settings.skills.length} skills` : ""}</span></div><Link to="/settings" aria-label="Update job preferences"><ArrowRight size={17} /></Link></div>
        <Link to="/resume-studio" className="resume-promo">        <span><FileText size={20} /></span><div><strong>Make your resume stand out</strong><small>Tailor your experience to the next role.</small></div><ArrowRight size={17} /></Link>
      </section>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: number; detail: string; Icon: LucideIcon; tone: string }> = ({ label, value, detail, Icon, tone }) => (
  <article className="stat-card">
    <span className={`stat-icon ${tone}`}><Icon size={18} /></span>
    <div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-detail">{detail}</span></div>
  </article>
);

const CompactJob: React.FC<{ job: Job; onToggleSaved: (job: Job) => void; busy: boolean }> = ({ job, onToggleSaved, busy }) => (
  <div className="compact-job-row">
    <div className="compact-job-mark">{job.companyLogo ? <img src={job.companyLogo} alt="" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : (job.company || "J").charAt(0).toUpperCase()}</div>
    <div className="compact-job-info"><Link to={`/jobs/${job._id}`}>{job.title}</Link><span>{job.company} · {job.location || "Location not listed"}</span></div>
    <button className={`icon-button${job.isSaved ? " is-saved" : ""}`} type="button" onClick={() => onToggleSaved(job)} disabled={busy} aria-label={job.isSaved ? "Unsave job" : "Save job"}><Bookmark size={17} fill={job.isSaved ? "currentColor" : "none"} /></button>
  </div>
);

const EmptyState: React.FC<{ title: string; text: string; action?: React.ReactNode }> = ({ title, text, action }) => (
  <div className="empty-panel"><strong>{title}</strong><span>{text}</span>{action}</div>
);

