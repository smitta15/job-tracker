import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Bookmark, BriefcaseBusiness, Building2, Check, ChevronDown, ChevronUp, LucideIcon, MapPin, Sparkles } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getJob, setJobSaved } from "../api/client";
import { Job } from "../types";
import { salaryLabel } from "../components/JobTile";

const DESCRIPTION_PREVIEW_LENGTH = 420;

const descriptionText = (description: string): string => {
  const withBreaks = description.replace(/<\/(p|div|li|h[1-6]|br)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n");
  return new DOMParser().parseFromString(withBreaks, "text/html").body.textContent?.replace(/\n{3,}/g, "\n\n").trim() || "";
};

const getDescriptionPreview = (text: string, maxLength = DESCRIPTION_PREVIEW_LENGTH): { preview: string; isExpandable: boolean } => {
  if (text.length <= maxLength) {
    return { preview: text, isExpandable: false };
  }
  const slice = text.slice(0, maxLength);
  const lastBreak = Math.max(slice.lastIndexOf("\n"), slice.lastIndexOf(". "), slice.lastIndexOf(" "));
  const cutoff = lastBreak > maxLength * 0.6 ? lastBreak : maxLength;
  return { preview: `${text.slice(0, cutoff).trimEnd()}…`, isExpandable: true };
};

const findSection = (text: string, label: RegExp): string[] => {
  const lines = text.split(/\n/).map((line) => line.trim()).filter(Boolean);
  const start = lines.findIndex((line) => label.test(line.replace(/:$/, "")));
  if (start < 0) return [];
  const result: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^(requirements?|qualifications?|responsibilities|what you('|’)ll do|what we('|’)re looking for|skills?|about the role)\s*:?\s*$/i.test(line)) break;
    result.push(line.replace(/^[•●▪*-]\s*/, ""));
  }
  return result.filter(Boolean);
};

export const JobDetailsPage: React.FC = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setIsDescriptionExpanded(false);
    getJob(id).then((value) => { if (active) setJob(value); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load this job"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const toggleSaved = async () => {
    if (!job) return;
    setSaving(true);
    setError("");
    try { setJob(await setJobSaved(job._id, !job.isSaved)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update saved jobs"); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="loading-panel"><span className="loading-spinner" /> Loading job details…</div>;
  if (!job) return <div className="empty-page-state"><h2>Job unavailable</h2><p>{error || "This posting may have expired or was removed."}</p><button className="button button-outline" onClick={() => navigate("/jobs")}><ArrowLeft size={16} /> Back to jobs</button></div>;

  const description = descriptionText(job.description || "");
  const { preview: descriptionPreview, isExpandable } = getDescriptionPreview(description);
  const displayedDescription = isDescriptionExpanded || !isExpandable ? description : descriptionPreview;
  const responsibilities = findSection(description, /^(responsibilities|what you('|’)ll do|what you will do)$/i);
  const qualifications = findSection(description, /^(requirements?|qualifications?|what we('|’)re looking for)$/i);
  const skills = [...new Set([...(job.matchedSkills || []), ...(job.missingSkills || [])])];
  const matchedSkillSet = new Set((job.matchedSkills || []).map((skill) => skill.toLowerCase()));
  const postedDate = job.postedAt ? new Date(job.postedAt) : null;

  return (
    <div className="workspace-page job-details-page">
      <Link to="/jobs" className="back-link"><ArrowLeft size={16} /> Back to Find Jobs</Link>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="job-detail-hero panel">
        <div className="job-detail-brand">
          <div className="job-detail-logo">{job.companyLogo ? <img src={job.companyLogo} alt="" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : (job.company || "J").charAt(0).toUpperCase()}</div>
          <div><span className="job-source-label">Original source · {job.provider === "remotive" ? "Remotive" : job.provider}</span><h1>{job.title}</h1><p>{job.company} <span>·</span> {job.location || "Location not listed"}</p></div>
        </div>
        <div className="job-detail-actions">
          <button type="button" className={`button ${job.isSaved ? "button-saved" : "button-outline"}`} onClick={toggleSaved} disabled={saving}><Bookmark size={16} fill={job.isSaved ? "currentColor" : "none"} />{saving ? "Saving…" : job.isSaved ? "Saved" : "Save job"}</button>
          <Link className="button button-primary" to={`/resume-studio?jobId=${encodeURIComponent(job._id)}`}><Sparkles size={16} /> Build my resume</Link>
        </div>
      </section>

      <div className="job-detail-layout">
        <main className="job-detail-main">
          <section className="panel job-description-panel">
            <div className="panel-heading"><div><h2>About this role</h2><p>Original job description from the provider.</p></div></div>
            {description ? (
              <div className="job-description-body">
                <div className="job-description-copy">{displayedDescription}</div>
                {isExpandable && (
                  <button
                    type="button"
                    className="description-toggle-btn"
                    onClick={() => setIsDescriptionExpanded((expanded) => !expanded)}
                    aria-expanded={isDescriptionExpanded}
                  >
                    {isDescriptionExpanded ? (
                      <>Read Less <ChevronUp size={15} /></>
                    ) : (
                      <>Read More <ChevronDown size={15} /></>
                    )}
                  </button>
                )}
              </div>
            ) : <p className="muted-copy">The provider did not include a full description.</p>}
            {(isDescriptionExpanded || !isExpandable) && responsibilities.length > 0 && <div className="detail-subsection"><h3>Responsibilities</h3><ul>{responsibilities.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>}
            {(isDescriptionExpanded || !isExpandable) && qualifications.length > 0 && <div className="detail-subsection"><h3>Qualifications</h3><ul>{qualifications.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>}
          </section>
          {skills.length > 0 && (
            <section className="panel detail-skills-panel">
              <div className="panel-heading">
                <div>
                  <h2>Skills in your profile match</h2>
                  <p>Compare your profile with skills mentioned for this listing.</p>
                </div>
                <span className="detail-skills-summary">
                  {job.matchedSkills.length}/{skills.length} matched
                </span>
              </div>
              <div className="detail-skill-list">
                {skills.map((skill) => {
                  const isMatched = matchedSkillSet.has(skill.toLowerCase());
                  return (
                    <span className={`detail-skill${isMatched ? " matched" : ""}`} key={skill}>
                      {isMatched && <Check size={12} aria-hidden="true" />}
                      {skill}
                    </span>
                  );
                })}
              </div>
            </section>
          )}
        </main>
        <aside className="job-detail-sidebar">
          <section className="panel role-facts-panel">
            <h2>Role overview</h2>
            <Fact Icon={Building2} label="Company" value={job.company || "Not specified"} />
            <Fact Icon={MapPin} label="Location" value={job.location || "Not specified"} />
            <Fact Icon={BriefcaseBusiness} label="Work type" value={job.employmentType?.replace(/_/g, " ") || "Not specified"} />
            <Fact Icon={Sparkles} label="Salary / stipend" value={salaryLabel(job)} />
            {postedDate && !Number.isNaN(postedDate.getTime()) && <Fact Icon={ArrowUpRight} label="Listed" value={postedDate.toLocaleDateString()} />}
            {job.matchScore > 0 && <div className="match-overview"><span>Profile match</span><strong>{job.matchScore}%</strong><div><i style={{ width: `${job.matchScore}%` }} /></div></div>}
          </section>
          <section className="panel source-panel"><h2>Apply through the provider</h2>
            {job.externalApplicationUrl ? <a href={job.externalApplicationUrl} target="_blank" rel="noopener noreferrer" className="button button-primary button-full">Apply on provider site <ArrowUpRight size={16} /></a> : <p className="muted-copy">The provider didn’t supply a separate application URL. Use the original posting to check application instructions.</p>}
            {job.jobUrl ? <a href={job.jobUrl} target="_blank" rel="noopener noreferrer" className="original-job-link">Open original job posting <ArrowUpRight size={15} /></a> : <p className="muted-copy">Original posting URL unavailable.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
};

const Fact: React.FC<{ Icon: LucideIcon; label: string; value: string }> = ({ Icon, label, value }) => (
  <div className="role-fact"><span><Icon size={16} /></span><div><small>{label}</small><strong>{value}</strong></div></div>
);
