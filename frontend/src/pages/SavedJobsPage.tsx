import React, { useCallback, useEffect, useState } from "react";
import { Bookmark, Search } from "lucide-react";
import { getJobs, setJobSaved } from "../api/client";
import { Job } from "../types";
import { JobTile } from "../components/JobTile";

export const SavedJobsPage: React.FC = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyJob, setBusyJob] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getJobs({ saved: true, search: search.trim() || undefined, sort: "newest", page, limit: 12 });
      setJobs(result.jobs);
      setPages(result.pagination.pages);
      setTotal(result.pagination.total);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load saved jobs");
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => { setPage(1); }, [search]);
  useEffect(() => { void load(); }, [load]);

  const remove = async (job: Job) => {
    setBusyJob(job._id);
    try {
      await setJobSaved(job._id, false);
      setJobs((items) => items.filter((item) => item._id !== job._id));
      setTotal((count) => Math.max(0, count - 1));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove this saved job");
    } finally {
      setBusyJob("");
    }
  };

  return (
    <div className="workspace-page">
      <section className="page-intro-row">
        <div><div className="eyebrow"><Bookmark size={14} /> YOUR SHORTLIST</div><h1>Saved jobs</h1><p>Keep promising opportunities close while you decide what’s next.</p></div>
        <span className="saved-count-badge">{total} saved</span>
      </section>
      <label className="saved-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search saved roles or companies" aria-label="Search saved jobs" /></label>
      {error && <div className="inline-alert" role="alert">{error}<button onClick={() => void load()}>Try again</button></div>}
      {loading ? <div className="loading-panel"><span className="loading-spinner" /> Loading your saved jobs…</div> : jobs.length ? (
        <>
          <div className="jobs-discovery-grid">{jobs.map((job) => <JobTile key={job._id} job={job} savedMode onToggleSaved={remove} busy={busyJob === job._id} />)}</div>
          {pages > 1 && <nav className="page-pagination" aria-label="Saved job pages"><span>Page {page} of {pages}</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div></nav>}
        </>
      ) : <div className="empty-page-state"><span className="empty-state-icon"><Bookmark size={24} /></span><h2>{search ? "No saved jobs match" : "Your shortlist starts here"}</h2><p>{search ? "Try a different title or company." : "Save roles you’re interested in from Find Jobs. They’ll stay here for your next step."}</p></div>}
    </div>
  );
};
