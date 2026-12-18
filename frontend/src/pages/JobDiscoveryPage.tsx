import React, { useCallback, useEffect, useState } from "react";
import { BriefcaseBusiness, CalendarDays, MapPin, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { getJobs, setJobSaved, triggerSync } from "../api/client";
import { Job } from "../types";
import { JobTile } from "../components/JobTile";

const TIMEFRAME_LABELS: Record<string, string> = {
  today: "Today",
  "3d": "Past 3 days",
  "7d": "Past 7 days",
  "14d": "Past 14 days",
  "30d": "Past 30 days",
};

export const JobDiscoveryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTimeframe = searchParams.get("timeframe") || "";

  const [jobs, setJobs] = useState<Job[]>([]);
  const [query, setQuery] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [location, setLocation] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [timeframe, setTimeframe] = useState(initialTimeframe);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyJob, setBusyJob] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const paramTimeframe = searchParams.get("timeframe") || "";
    setTimeframe((current) => (current === paramTimeframe ? current : paramTimeframe));
  }, [searchParams]);

  useEffect(() => { setPage(1); }, [searchTerm, location, employmentType, remoteOnly, timeframe]);

  const updateTimeframe = (nextTimeframe: string) => {
    setTimeframe(nextTimeframe);
    const next = new URLSearchParams(searchParams);
    if (nextTimeframe) next.set("timeframe", nextTimeframe);
    else next.delete("timeframe");
    setSearchParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getJobs({
        search: searchTerm || undefined,
        location: location.trim() || undefined,
        employmentType: employmentType || undefined,
        remote: remoteOnly || undefined,
        timeframe: timeframe || undefined,
        sort: timeframe ? "newest" : "recommended",
        page,
        limit: 12,
      });
      setJobs(result.jobs);
      setPages(result.pagination.pages);
      setTotal(result.pagination.total);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load jobs");
    } finally {
      setLoading(false);
    }
  }, [searchTerm, location, employmentType, remoteOnly, timeframe, page]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  const toggleSaved = async (job: Job) => {
    setBusyJob(job._id);
    setError("");
    try {
      const updated = await setJobSaved(job._id, !job.isSaved);
      setJobs((items) => items.map((item) => item._id === job._id ? updated : item));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update saved jobs");
    } finally {
      setBusyJob("");
    }
  };

  const searchJobs = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearching(true);
    setError("");
    setNotice("");
    const role = query.trim();
    setSearchTerm(role);
    setPage(1);
    try {
      const result = await triggerSync({ role, location: location.trim() });
      setNotice(result.providersSkipped.length
        ? `Some job sources are on a refresh cooldown. Showing matching listings already available.`
        : result.processed
          ? `Search complete. ${result.processed} genuine listings were checked from ${result.providersUpdated.join(", ") || "connected sources"}.`
          : "No new matching listings were returned. Showing matching listings already available.");
      setRefreshKey((current) => current + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not search job listings");
    } finally {
      setSearching(false);
    }
  };

  const hasFilters = Boolean(searchTerm || location || employmentType || remoteOnly || timeframe);

  return (
    <div className="workspace-page">
      <section className="page-intro-row">
        <div>
          <div className="eyebrow"><Sparkles size={14} /> JOB DISCOVERY</div>
          <h1>Find your next opportunity</h1>
          <p>Search for any role, company, keyword, or location.</p>
        </div>
      </section>

      <form className="job-search-panel" onSubmit={(event) => void searchJobs(event)}>
        <label className="search-input-wrap">
          <Search size={19} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Job title, company, or keywords" aria-label="Search jobs" />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear job search">×</button>}
        </label>
        <label className="search-input-wrap location-search">
          <MapPin size={18} />
          <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Location" aria-label="Filter by location" />
        </label>
        <button type="submit" className="button button-primary search-submit" disabled={searching}><Search size={16} />{searching ? "Searching…" : "Search jobs"}</button>
      </form>
      <p className="job-search-hint">Enter a title or keyword to find specific opportunities. Leave the title blank to search across job types.</p>

      <section className="job-results-toolbar">
        <div className="job-results-count">
          <strong>{total}</strong> opportunities
          {timeframe && TIMEFRAME_LABELS[timeframe] && (
            <span className="active-timeframe-pill">
              <CalendarDays size={13} />
              {TIMEFRAME_LABELS[timeframe]}
              <button type="button" onClick={() => updateTimeframe("")} aria-label="Clear date filter">×</button>
            </span>
          )}
        </div>
        <div className="job-filter-row">
          <label>
            <CalendarDays size={15} />
            <select aria-label="Filter by date posted" value={timeframe} onChange={(event) => updateTimeframe(event.target.value)}>
              <option value="">Any time</option>
              <option value="today">Today</option>
              <option value="3d">Past 3 days</option>
              <option value="7d">Past 7 days</option>
              <option value="14d">Past 14 days</option>
              <option value="30d">Past 30 days</option>
            </select>
          </label>
          <label><SlidersHorizontal size={15} /><select aria-label="Filter by employment type" value={employmentType} onChange={(event) => setEmploymentType(event.target.value)}>
            <option value="">All job types</option><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="internship">Internship</option>
          </select></label>
          <label className="remote-filter"><input type="checkbox" checked={remoteOnly} onChange={(event) => setRemoteOnly(event.target.checked)} />Remote only</label>
        </div>
      </section>

      {notice && <div className="inline-notice" role="status">{notice}<button onClick={() => setNotice("")}>Dismiss</button></div>}
      {error && <div className="inline-alert" role="alert">{error}<button onClick={() => void load()}>Try again</button></div>}

      {loading ? (
        <div className="loading-panel"><span className="loading-spinner" /> Loading genuine provider listings…</div>
      ) : jobs.length ? (
        <>
          <div className="jobs-discovery-grid">
            {jobs.map((job) => <JobTile key={job._id} job={job} onToggleSaved={toggleSaved} busy={busyJob === job._id} />)}
          </div>
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      ) : (
        <div className="empty-page-state">
          <span className="empty-state-icon"><BriefcaseBusiness size={24} /></span>
          <h2>{hasFilters ? "No opportunities match your search" : "No listings available yet"}</h2>
          <p>{hasFilters ? "Try a broader job title, keyword, date range, or location." : "Enter your search criteria above and select Search jobs. We never show sample job listings."}</p>
          {hasFilters && <div><button className="button button-outline" onClick={() => { setQuery(""); setSearchTerm(""); setLocation(""); setEmploymentType(""); setRemoteOnly(false); updateTimeframe(""); }}>Clear search and filters</button></div>}
        </div>
      )}
    </div>
  );
};

const Pagination: React.FC<{ page: number; pages: number; onChange: (page: number) => void }> = ({ page, pages, onChange }) => (
  pages > 1 ? <nav className="page-pagination" aria-label="Job result pages">
    <span>Page {page} of {pages}</span>
    <div><button disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button><button disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button></div>
  </nav> : null
);
