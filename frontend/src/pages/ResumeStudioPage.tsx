import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  Download,
  FileText,
  GraduationCap,
  Lightbulb,
  LoaderCircle,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  deleteResume,
  generateTailoredResume,
  getAiStatus,
  getJob,
  getJobs,
  getResume,
  getResumes,
  improveResume,
  saveResume,
} from "../api/client";
import {
  Job,
  ResumeContent,
  ResumeEntry,
  ResumeJobContext,
  ResumeSuggestion,
  SavedResume,
} from "../types";
import { createEmptyEntry, createEmptyResume, makeJobContext, parseResumeText, pdfTextItemsToLines, analyzeResumeMatch } from "../utils/resume";
import {
  ActiveResumeTemplateId,
  ATS_SECTION_HEADINGS,
  evaluateAtsReadiness,
  getResumeTemplate,
  normalizeTemplateId,
  RESUME_TEMPLATES,
} from "../utils/resumeTemplates";
import { exportAtsResumePdf } from "../utils/resumePdf";

type EntrySection = "education" | "experience" | "projects" | "certifications" | "achievements";
type ReviewSuggestion = ResumeSuggestion & { state: "pending" | "accepted" | "rejected"; editedText: string };

const sectionTitles: Record<EntrySection, string> = {
  education: "Education",
  experience: "Experience & internships",
  projects: "Projects",
  certifications: "Certifications",
  achievements: "Achievements",
};

const sectionDescriptions: Record<string, string> = {
  summary: "A concise introduction grounded in your actual background.",
  skills: "Keep skills accurate and specific to your experience.",
  education: "Degrees, courses, and academic qualifications.",
  experience: "Work history, internships, and responsibilities.",
  projects: "Selected work that demonstrates your skills.",
  certifications: "Credentials and professional certifications.",
  achievements: "Awards, publications, and measurable accomplishments.",
};

export const ResumeStudioPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const targetJobId = searchParams.get("jobId") || "";
  const fileInput = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState<ResumeContent>(createEmptyResume);
  const [title, setTitle] = useState("Untitled resume");
  const [resumeId, setResumeId] = useState("");
  const [savedResumes, setSavedResumes] = useState<SavedResume[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobContext, setJobContext] = useState<ResumeJobContext | null>(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiModel, setAiModel] = useState("");
  const [hasStarted, setHasStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [manualJobTitle, setManualJobTitle] = useState("");
  const [manualCompany, setManualCompany] = useState("");
  const [manualDescription, setManualDescription] = useState("");
  const [customSectionTitle, setCustomSectionTitle] = useState("");
  const [template, setTemplate] = useState<ActiveResumeTemplateId>("ats-modern");
  const [suggestions, setSuggestions] = useState<ReviewSuggestion[]>([]);
  const [uploadedResumeSource, setUploadedResumeSource] = useState<ResumeContent | null>(null);
  const [tailoringSummary, setTailoringSummary] = useState<{
    notes: string;
    highlightedSkills: string[];
    jobTitle: string;
    jobCompany: string;
  } | null>(null);
  const tailoringRequest = useRef(0);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [resumesResult, jobsResult, aiResult] = await Promise.allSettled([
        getResumes(),
        getJobs({ sort: "newest", limit: 100 }),
        getAiStatus(),
      ]);
      if (resumesResult.status === "fulfilled") setSavedResumes(resumesResult.value);
      else setError(resumesResult.reason instanceof Error ? resumesResult.reason.message : "Could not load saved resumes");
      let loadedJobs: Job[] = [];
      if (jobsResult.status === "fulfilled") {
        loadedJobs = [...jobsResult.value.jobs].sort((a, b) => Number(b.isSaved) - Number(a.isSaved));
      }
      if (aiResult.status === "fulfilled") {
        setAiConfigured(aiResult.value.configured);
        setAiModel(aiResult.value.model);
      }
      if (targetJobId) {
        const job = await getJob(targetJobId);
        const context = makeJobContext(job);
        setJobContext(context);
        setManualJobTitle(context.title);
        setManualCompany(context.company);
        setManualDescription(context.description);
        if (!loadedJobs.some((item) => item._id === job._id)) {
          loadedJobs = [job, ...loadedJobs];
        }
        setHasStarted(true);
      }
      setJobs(loadedJobs);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load Resume Studio");
    } finally {
      setLoading(false);
    }
  }, [targetJobId]);

  useEffect(() => { void loadWorkspace(); }, [loadWorkspace]);

  const match = useMemo(
    () => analyzeResumeMatch(content, jobContext?.description || ""),
    [content, jobContext?.description]
  );

  const atsReadiness = useMemo(() => evaluateAtsReadiness(content), [content]);
  const activeTemplate = useMemo(() => getResumeTemplate(template), [template]);

  useEffect(() => {
    const description = jobContext?.description.trim();
    if (!uploadedResumeSource || !description || !aiConfigured) return;

    const requestId = ++tailoringRequest.current;
    const timer = window.setTimeout(() => {
      setBusy("tailoring");
      setError("");
      setNotice("Preparing job-specific resume suggestions for your review…");
      void improveResume(uploadedResumeSource, description, jobContext?.title, jobContext?.company)
        .then((result) => {
          if (requestId !== tailoringRequest.current) return;
          setSuggestions(result.suggestions.map((suggestion) => ({
            ...suggestion,
            state: "pending",
            editedText: suggestion.suggestedText,
          })));
          setAiModel(result.model);
          setNotice(result.suggestions.length
            ? `${result.suggestions.length} tailored suggestions are ready. Review and accept, reject, or edit each one. Your original resume stays unchanged until you accept a suggestion.`
            : "Your resume is parsed and editable. No safe, source-grounded rewrites were returned.");
        })
        .catch((reason) => {
          if (requestId !== tailoringRequest.current) return;
          setError(reason instanceof Error ? reason.message : "AI suggestions could not be generated");
          setNotice("Your resume is parsed and editable, but job-specific suggestions could not be prepared.");
        })
        .finally(() => {
          if (requestId === tailoringRequest.current) setBusy("");
        });
    }, 350);

    return () => {
      window.clearTimeout(timer);
      if (requestId === tailoringRequest.current) {
        tailoringRequest.current += 1;
        setBusy("");
      }
    };
  }, [uploadedResumeSource, jobContext?.description, aiConfigured]);

  const updatePersonal = (field: keyof ResumeContent["personal"], value: string) => {
    setContent((current) => ({ ...current, personal: { ...current.personal, [field]: value } }));
  };

  const updateEntry = (section: EntrySection | `custom:${string}`, id: string, field: keyof ResumeEntry, value: string) => {
    setContent((current) => {
      if (section.startsWith("custom:")) {
        const customId = section.slice("custom:".length);
        return {
          ...current,
          customSections: current.customSections.map((custom) => custom.id === customId
            ? { ...custom, entries: custom.entries.map((entry) => entry.id === id ? { ...entry, [field]: value } : entry) }
            : custom),
        };
      }
      const entrySection = section as EntrySection;
      return {
        ...current,
        [entrySection]: current[entrySection].map((entry) => entry.id === id ? { ...entry, [field]: value } : entry),
      };
    });
  };

  const addEntry = (section: EntrySection | `custom:${string}`) => {
    const entry = createEmptyEntry();
    setContent((current) => section.startsWith("custom:")
      ? {
          ...current,
          customSections: current.customSections.map((custom) => custom.id === section.slice(7)
            ? { ...custom, entries: [...custom.entries, entry] }
            : custom),
        }
      : { ...current, [section as EntrySection]: [...current[section as EntrySection], entry] });
  };

  const removeEntry = (section: EntrySection | `custom:${string}`, id: string) => {
    setContent((current) => section.startsWith("custom:")
      ? {
          ...current,
          customSections: current.customSections.map((custom) => custom.id === section.slice(7)
            ? { ...custom, entries: custom.entries.filter((entry) => entry.id !== id) }
            : custom),
        }
      : { ...current, [section as EntrySection]: current[section as EntrySection].filter((entry) => entry.id !== id) });
  };

  const selectTemplate = (nextTemplate: ActiveResumeTemplateId) => {
    setTemplate(nextTemplate);
    setContent((current) => ({ ...current, template: nextTemplate }));
  };

  const startNew = () => {
    setContent({ ...createEmptyResume(), template });
    setUploadedResumeSource(null);
    setUploadedFileName("");
    setTitle("Untitled resume");
    setResumeId("");
    setSuggestions([]);
    setHasStarted(true);
    setError("");
  };

  const useSavedResume = async (id: string) => {
    if (!id) return;
    setBusy("resume");
    setError("");
    try {
      const saved = await getResume(id);
      setContent(saved.content);
      setTemplate(normalizeTemplateId(saved.content.template));
      setUploadedResumeSource(null);
      setUploadedFileName("");
      setTitle(saved.title);
      setResumeId(saved._id);
      if (!targetJobId && !jobContext?.description.trim() && saved.jobContext) {
        setJobContext(saved.jobContext);
        setManualJobTitle(saved.jobContext.title || "");
        setManualCompany(saved.jobContext.company || "");
        setManualDescription(saved.jobContext.description || "");
      }
      setSuggestions([]);
      setTailoringSummary(null);
      setHasStarted(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open this resume");
    } finally {
      setBusy("");
    }
  };

  const uploadResume = async (file?: File) => {
    if (!file) return;
    setError("");
    setNotice("");
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Choose a PDF resume. Your file is read in this browser and is not changed.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("PDF resumes must be 10 MB or smaller.");
      return;
    }
    setBusy("upload");
    setUploadedResumeSource(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") {
        throw new Error("This file does not have a valid PDF signature.");
      }
      const [{ getDocument, GlobalWorkerOptions }, { default: pdfWorkerUrl }] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
      ]);
      GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      const pdf = await getDocument({ data: bytes }).promise;
      if (pdf.numPages > 30) throw new Error("PDF resumes must have 30 pages or fewer.");
      const textByPage: string[] = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const text = await page.getTextContent();
        textByPage.push(pdfTextItemsToLines(text.items));
      }
      const extracted = textByPage.join("\n").trim();
      if (extracted.length < 20) {
        throw new Error("No selectable text was found. This may be a scanned PDF; OCR is not available in this browser.");
      }
      const parsedContent = { ...parseResumeText(extracted), template };
      setContent(parsedContent);
      setUploadedResumeSource(parsedContent);
      setTitle(file.name.replace(/\.pdf$/i, "").slice(0, 120) || "Uploaded resume");
      setResumeId("");
      setUploadedFileName(file.name);
      setSuggestions([]);
      setHasStarted(true);
      if (jobContext?.description.trim() && !aiConfigured) {
        setNotice("Resume parsed and editable. AI suggestions need backend AI_API_KEY configuration; your job match is shown separately.");
      } else {
        setNotice("Resume information extracted into editable sections. Select a saved job or add its description to automatically prepare job-specific suggestions. Your original PDF remains unchanged.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read the PDF. Try another selectable-text PDF.");
    } finally {
      setBusy("");
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const saveCurrentResume = async () => {
    setBusy("save");
    setError("");
    setNotice("");
    try {
      const saved = await saveResume(
        { title: title.trim() || "Untitled resume", content: { ...content, template }, jobContext },
        resumeId || undefined
      );
      setResumeId(saved._id);
      setTitle(saved.title);
      setSavedResumes((current) => [saved, ...current.filter((resume) => resume._id !== saved._id)]);
      setNotice("Resume saved to your private workspace.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this resume");
    } finally {
      setBusy("");
    }
  };

  const deleteSavedResume = async (resume: SavedResume) => {
    if (!window.confirm(`Delete “${resume.title}” from saved resumes?`)) return;
    setBusy("delete");
    try {
      await deleteResume(resume._id);
      setSavedResumes((current) => current.filter((item) => item._id !== resume._id));
      if (resumeId === resume._id) startNew();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete this resume");
    } finally {
      setBusy("");
    }
  };

  const chooseJob = async (id: string) => {
    setError("");
    setTailoringSummary(null);
    if (!id) {
      setJobContext(null);
      setManualJobTitle("");
      setManualCompany("");
      setManualDescription("");
      return;
    }
    try {
      const job = await getJob(id);
      const context = makeJobContext(job);
      setJobContext(context);
      setManualJobTitle(context.title);
      setManualCompany(context.company);
      setManualDescription(context.description);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load this job");
    }
  };

  const setManualContext = (field: keyof Pick<ResumeJobContext, "title" | "company" | "description">, value: string) => {
    const next = {
      jobId: jobContext?.jobId || "",
      title: field === "title" ? value : manualJobTitle,
      company: field === "company" ? value : manualCompany,
      description: field === "description" ? value : manualDescription,
    };
    if (field === "title") setManualJobTitle(value);
    if (field === "company") setManualCompany(value);
    if (field === "description") setManualDescription(value);
    setJobContext(next);
  };

  const generateForSelectedJob = async () => {
    if (!jobContext?.description?.trim()) {
      setError("Select a job or paste its complete job description before generating a tailored resume.");
      return;
    }
    setBusy("generate");
    setError("");
    setNotice("");
    try {
      const result = await generateTailoredResume({ ...content, template }, jobContext);
      setContent({ ...result.content, template });
      setHasStarted(true);
      if (!resumeId && (title === "Untitled resume" || !title.trim())) {
        const nextTitle = [result.jobTitle || jobContext.title, result.jobCompany || jobContext.company]
          .filter(Boolean)
          .join(" — ");
        if (nextTitle) setTitle(`${nextTitle.slice(0, 108)} Resume`);
      }
      if (result.jobDescription && result.jobDescription.length > manualDescription.length) {
        setManualDescription(result.jobDescription);
        setJobContext((current) => current ? { ...current, description: result.jobDescription } : current);
      }
      setTailoringSummary({
        notes: result.tailoringNotes,
        highlightedSkills: result.highlightedSkills,
        jobTitle: result.jobTitle || jobContext.title,
        jobCompany: result.jobCompany || jobContext.company,
      });
      setNotice(result.tailoringNotes);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not generate a job-specific resume");
    } finally {
      setBusy("");
    }
  };

  const requestImprovements = async () => {
    if (!jobContext?.description) {
      setError("Choose a job or add its full job description before requesting suggestions.");
      return;
    }
    setBusy("ai");
    setError("");
    setNotice("");
    try {
      const result = await improveResume(content, jobContext.description, jobContext.title, jobContext.company);
      setSuggestions(result.suggestions.map((suggestion) => ({ ...suggestion, state: "pending", editedText: suggestion.suggestedText })));
      setAiModel(result.model);
      setNotice(result.suggestions.length
        ? "Suggestions are ready for review. Nothing has been changed in your resume."
        : "No safe, source-grounded rewrites were returned. Your resume has not been changed.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not generate suggestions");
    } finally {
      setBusy("");
    }
  };

  const suggestionCurrentValue = (suggestion: ReviewSuggestion): string => {
    if (suggestion.section === "summary") return content.summary;
    if (suggestion.section.startsWith("custom:")) {
      const custom = content.customSections.find((section) => `custom:${section.id}` === suggestion.section);
      return custom?.entries.find((entry) => entry.id === suggestion.entryId)?.description || "";
    }
    const section = content[suggestion.section as EntrySection];
    return section?.find((entry) => entry.id === suggestion.entryId)?.description || "";
  };

  const reviewSuggestion = (index: number, decision: "accepted" | "rejected") => {
    const suggestion = suggestions[index];
    if (decision === "accepted" && suggestionCurrentValue(suggestion) !== suggestion.originalText) {
      setError("This source text changed after the AI suggestion. Generate a fresh suggestion before accepting it.");
      return;
    }
    if (decision === "accepted") {
      if (suggestion.section === "summary") {
        setContent((current) => ({ ...current, summary: suggestion.editedText }));
      } else if (suggestion.entryId) {
        updateEntry(suggestion.section as EntrySection | `custom:${string}`, suggestion.entryId, "description", suggestion.editedText);
      }
    }
    setSuggestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, state: decision } : item));
    setError("");
  };

  const addCustomSection = () => {
    const customTitle = customSectionTitle.trim();
    if (!customTitle) return;
    if (content.customSections.length >= 8) {
      setError("You can add up to eight custom sections.");
      return;
    }
    const id = `custom-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`;
    setContent((current) => ({
      ...current,
      customSections: [...current.customSections, { id, title: customTitle.slice(0, 80), entries: [] }],
      sectionOrder: [...current.sectionOrder, `custom:${id}`],
    }));
    setCustomSectionTitle("");
  };

  const reorderSection = (section: string, direction: -1 | 1) => {
    setContent((current) => {
      const order = current.sectionOrder.filter((item) => item === "summary" || item === "skills" ||
        item in sectionTitles || item.startsWith("custom:"));
      for (const key of ["summary", "experience", "projects", "education", "skills", "certifications", "achievements"]) {
        if (!order.includes(key)) order.push(key);
      }
      for (const custom of current.customSections) {
        const key = `custom:${custom.id}`;
        if (!order.includes(key)) order.push(key);
      }
      const index = order.indexOf(section);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= order.length) return current;
      [order[index], order[next]] = [order[next], order[index]];
      return { ...current, sectionOrder: order };
    });
  };

  const downloadPdf = async () => {
    setBusy("export");
    setError("");
    try {
      await exportAtsResumePdf(content, title, template);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not generate the resume PDF");
    } finally {
      setBusy("");
    }
  };

  if (loading) return <div className="loading-panel"><span className="loading-spinner" /> Opening Resume Studio…</div>;

  const selectJobId = jobContext?.jobId || "";
  const jobMatch = match.score === null ? null : match.score;
  const orderedSections = content.sectionOrder.filter((key) => key in sectionTitles || key === "summary" || key === "skills" || key.startsWith("custom:"));
  const availableSections = new Set(orderedSections);
  for (const key of ["summary", "experience", "projects", "education", "skills", "certifications", "achievements"]) {
    if (!availableSections.has(key)) orderedSections.push(key);
  }
  content.customSections.forEach((custom) => { if (!availableSections.has(`custom:${custom.id}`)) orderedSections.push(`custom:${custom.id}`); });

  return (
    <div className="workspace-page resume-studio-page">
      <section className="page-intro-row resume-intro">
        <div><div className="eyebrow"><Sparkles size={14} /> CAREER TOOLS</div><h1>Resume Studio</h1><p>Tell your story clearly. Tailor your resume to a role without changing the facts.</p></div>
        <div className="resume-intro-actions">
          <button type="button" className="button button-outline" onClick={() => void downloadPdf()} disabled={!hasStarted || busy === "export"}><Download size={16} />{busy === "export" ? "Preparing PDF…" : "Download PDF"}</button>
          <button type="button" className="button button-primary" onClick={saveCurrentResume} disabled={!hasStarted || busy === "save"}><Save size={16} />{busy === "save" ? "Saving…" : "Save resume"}</button>
        </div>
      </section>

      {error && <div className="inline-alert" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={15} /></button></div>}
      {notice && <div className="inline-notice" role="status">{notice}<button onClick={() => setNotice("")}>Dismiss</button></div>}

      {targetJobId && jobContext && <div className="resume-job-context-banner"><Sparkles size={17} /><div><strong>Building for {jobContext.title}</strong><span>{jobContext.company} · Job description passed from its details page</span></div><Link to={`/jobs/${encodeURIComponent(targetJobId)}`}>View job <ArrowRight size={14} /></Link></div>}

      <section className="resume-start-panel panel">
        <div className="resume-start-heading"><div><h2>Start with your experience</h2><p>Choose an existing resume, upload a PDF, or begin with a blank draft.</p></div>
          <select aria-label="Open a saved resume" value={resumeId} onChange={(event) => void useSavedResume(event.target.value)} disabled={busy === "resume"}>
            <option value="">Previously saved resumes ({savedResumes.length})</option>
            {savedResumes.map((resume) => <option value={resume._id} key={resume._id}>{resume.title}</option>)}
          </select>
        </div>
        <div className="resume-start-options">
          <button type="button" className="resume-start-option" onClick={() => fileInput.current?.click()} disabled={busy === "upload" || busy === "tailoring"}>
            <span className="start-option-icon blue"><Upload size={19} /></span><span><strong>{busy === "upload" ? "Reading PDF…" : busy === "tailoring" ? "Preparing suggestions…" : "Upload existing resume"}</strong><small>PDF · up to 10 MB · extracted in this browser</small></span><ArrowRight size={17} />
          </button>
          <button type="button" className="resume-start-option" onClick={() => savedResumes[0] && void useSavedResume(savedResumes[0]._id)} disabled={!savedResumes.length || busy === "resume"}>
            <span className="start-option-icon violet"><FileText size={19} /></span><span><strong>Use a saved resume</strong><small>{savedResumes.length ? `${savedResumes.length} saved in your workspace` : "Save a resume to use it here"}</small></span><ArrowRight size={17} />
          </button>
          <button type="button" className="resume-start-option" onClick={startNew}>
            <span className="start-option-icon green"><Plus size={19} /></span><span><strong>Create a new resume</strong><small>Start with a clean, editable draft</small></span><ArrowRight size={17} />
          </button>
        </div>
        <input ref={fileInput} className="visually-hidden-file" type="file" accept="application/pdf,.pdf" onChange={(event) => void uploadResume(event.target.files?.[0])} />
        {uploadedFileName && <span className="uploaded-file-label"><Check size={14} /> Parsed {uploadedFileName}</span>}
      </section>

      <section className="resume-target-panel panel">
        <div className="resume-target-heading"><div><span className="resume-step-number">01</span><div><h2>Target job</h2><p>Select a tracked job or paste a complete description to automatically tailor your resume.</p></div></div><span className="private-data-label">Private to your workspace</span></div>
        <div className="resume-target-controls">
          <label className="resume-form-field"><span>Select a job</span><select value={selectJobId} onChange={(event) => void chooseJob(event.target.value)}><option value="">Choose a job…</option>{jobs.map((job) => <option key={job._id} value={job._id}>{job.isSaved ? "★ " : ""}{job.title} · {job.company}</option>)}</select></label>
          <span className="target-or">or</span>
          <div className="manual-job-fields">
            <label className="resume-form-field"><span>Job title</span><input value={manualJobTitle} onChange={(event) => setManualContext("title", event.target.value)} placeholder="e.g. Frontend Engineer" /></label>
            <label className="resume-form-field"><span>Company</span><input value={manualCompany} onChange={(event) => setManualContext("company", event.target.value)} placeholder="Company name" /></label>
          </div>
        </div>
        <label className="resume-form-field target-description-field"><span>Complete job description</span><textarea value={manualDescription} onChange={(event) => setManualContext("description", event.target.value)} placeholder="Paste the full job description here, or select a job above to load it automatically." maxLength={50000} rows={5} /></label>
        <div className="target-job-footer">
          {jobContext?.title || jobContext?.description ? (
            <div className="selected-target-summary">
              <Sparkles size={15} />
              <span>
                <strong>{jobContext.title || "Selected job"}</strong>
                {jobContext.company ? ` at ${jobContext.company}` : ""}
                {jobContext.description ? ` · ${jobContext.description.length.toLocaleString()} characters included` : ""}
              </span>
            </div>
          ) : (
            <span className="muted-copy">Select a job above or paste a complete job description to enable tailored generation.</span>
          )}
          <button
            type="button"
            className="button button-primary"
            onClick={() => void generateForSelectedJob()}
            disabled={!jobContext?.description?.trim() || busy === "generate"}
          >
            {busy === "generate" ? (
              <><LoaderCircle className="spin" size={16} />Tailoring resume…</>
            ) : (
              <><Sparkles size={16} />Generate tailored resume</>
            )}
          </button>
        </div>
        {tailoringSummary && (
          <div className="tailoring-summary-banner" role="status">
            <div>
              <strong>Tailored for {tailoringSummary.jobTitle}{tailoringSummary.jobCompany ? ` at ${tailoringSummary.jobCompany}` : ""}</strong>
              <p>{tailoringSummary.notes}</p>
            </div>
            {tailoringSummary.highlightedSkills.length > 0 && (
              <div className="tailoring-highlighted-skills">
                <span>Highlighted skills:</span>
                {tailoringSummary.highlightedSkills.slice(0, 8).map((skill) => (
                  <span className="match-chip matched" key={skill}><Check size={11} />{skill}</span>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <div className={`resume-workspace${hasStarted ? "" : " has-not-started"}`}>
        <div className="resume-editor-column">
          {hasStarted ? <>
            <section className="resume-editor-header panel">
              <div><span className="resume-step-number">02</span><div><h2>Your resume</h2><p>Edit every field before saving or exporting.</p></div></div>
              <div className="resume-title-control"><label htmlFor="resume-title">Resume name</label><input id="resume-title" value={title} onChange={(event) => setTitle(event.target.value.slice(0, 120))} maxLength={120} /></div>
            </section>

            <section className="resume-editor-section panel">
              <SectionHeading title="Personal details" description="Your contact details, shown at the top of the resume." icon={<UserRound size={17} />} />
              <div className="resume-personal-grid">
                <ResumeField label="Full name" value={content.personal.name} onChange={(value) => updatePersonal("name", value)} />
                <ResumeField label="Email" value={content.personal.email} onChange={(value) => updatePersonal("email", value)} />
                <ResumeField label="Phone" value={content.personal.phone} onChange={(value) => updatePersonal("phone", value)} />
                <ResumeField label="Location" value={content.personal.location} onChange={(value) => updatePersonal("location", value)} />
                <ResumeField label="LinkedIn URL" value={content.personal.linkedin} onChange={(value) => updatePersonal("linkedin", value)} />
                <ResumeField label="Portfolio URL" value={content.personal.portfolio} onChange={(value) => updatePersonal("portfolio", value)} />
              </div>
            </section>

            <section className="resume-editor-section panel">
              <SectionHeading title="Arrange resume sections" description="Change the order to put your strongest, most relevant information first." icon={<GraduationCap size={17} />} />
              <ol className="section-order-list">{orderedSections.map((key, index) => <li key={key}><span>{index + 1}</span><strong>{sectionTitle(key, content.customSections)}</strong><div><button disabled={index === 0} onClick={() => reorderSection(key, -1)} aria-label={`Move ${sectionTitle(key, content.customSections)} up`}><ArrowUp size={14} /></button><button disabled={index === orderedSections.length - 1} onClick={() => reorderSection(key, 1)} aria-label={`Move ${sectionTitle(key, content.customSections)} down`}><ArrowDown size={14} /></button></div></li>)}</ol>
            </section>

            {orderedSections.map((section) => {
              if (section === "summary") return <section className="resume-editor-section panel" key={section}><SectionHeading title="Professional summary" description={sectionDescriptions.summary} /><textarea className="resume-long-input" value={content.summary} maxLength={6000} onChange={(event) => setContent((current) => ({ ...current, summary: event.target.value }))} placeholder="Summarize your professional focus and experience using facts from your background." rows={5} /></section>;
              if (section === "skills") return <section className="resume-editor-section panel" key={section}><SectionHeading title="Technical skills" description={sectionDescriptions.skills} /><label className="resume-form-field"><span>Skills, separated by commas</span><textarea className="resume-long-input" rows={3} value={content.skills.join(", ")} onChange={(event) => setContent((current) => ({ ...current, skills: [...new Set(event.target.value.split(",").map((skill) => skill.trim()).filter(Boolean))].slice(0, 60) }))} placeholder="e.g. React, TypeScript, PostgreSQL" /></label><small className="field-note">Only list skills you can confidently discuss. Missing job skills are shown separately below.</small></section>;
              if (section.startsWith("custom:")) {
                const custom = content.customSections.find((item) => `custom:${item.id}` === section);
                return custom ? <EntrySectionEditor key={section} title={custom.title} description="Custom section you added." section={`custom:${custom.id}`} entries={custom.entries} onAdd={addEntry} onUpdate={updateEntry} onDelete={removeEntry} /> : null;
              }
              const entrySection = section as EntrySection;
              return <EntrySectionEditor key={section} title={sectionTitles[entrySection]} description={sectionDescriptions[entrySection]} section={entrySection} entries={content[entrySection]} onAdd={addEntry} onUpdate={updateEntry} onDelete={removeEntry} />;
            })}
            <section className="resume-editor-section panel custom-section-add">
              <div><h3>Add a custom section</h3><p>For example: publications, volunteering, or languages.</p></div>
              <div><input value={customSectionTitle} onChange={(event) => setCustomSectionTitle(event.target.value)} maxLength={80} placeholder="Section title" aria-label="Custom section title" /><button className="button button-outline button-small" onClick={addCustomSection} disabled={!customSectionTitle.trim()}><Plus size={15} />Add section</button></div>
            </section>
          </> : <section className="resume-editor-empty panel"><span className="resume-empty-icon"><FileText size={24} /></span><h2>Your workspace is ready</h2><p>{jobContext?.description?.trim() ? `Generate a resume tailored to ${jobContext.title || "your selected job"}, or start with a blank draft.` : "Pick one of the three starting options above or select a target job to generate a tailored resume."}</p><div className="resume-empty-actions">{jobContext?.description?.trim() && <button type="button" className="button button-primary" onClick={() => void generateForSelectedJob()} disabled={busy === "generate"}><Sparkles size={16} />{busy === "generate" ? "Tailoring resume…" : "Generate tailored resume"}</button>}<button type="button" className={`button ${jobContext?.description?.trim() ? "button-outline" : "button-primary"}`} onClick={startNew}><Plus size={16} />Start a new resume</button></div></section>}

          {hasStarted && <AiReviewPanel
            configured={aiConfigured}
            model={aiModel}
            busy={busy === "ai" || busy === "tailoring"}
            suggestions={suggestions}
            getCurrentValue={suggestionCurrentValue}
            onImprove={() => void requestImprovements()}
            onEdit={(index, value) => setSuggestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, editedText: value } : item))}
            onReview={reviewSuggestion}
            hasJobDescription={Boolean(jobContext?.description.trim())}
          />}
        </div>

        <aside className="resume-preview-column">
          <section className="resume-match-card panel">
            <div className="resume-match-heading"><div><span className="resume-step-number">03</span><div><h2>Job match</h2><p>Skill overlap, not a hiring prediction.</p></div></div>{jobMatch !== null && <strong>{jobMatch}%</strong>}</div>
            {!jobContext?.description ? <div className="match-empty-state">Choose a saved job or paste a job description to see a resume comparison.</div> : jobMatch === null ? <div className="match-empty-state">{match.explanation}</div> : <>
              <div className="match-meter"><i style={{ width: `${jobMatch}%` }} /></div><p className="match-explanation">{match.explanation}</p>
              <div className="match-skill-groups"><div><strong className="match-group-label">Matching skills <span>{match.matchingSkills.length}</span></strong><div className="match-chips">{match.matchingSkills.length ? match.matchingSkills.map((skill) => <span className="match-chip matched" key={skill}><Check size={12} />{skill}</span>) : <small>No overlap identified yet.</small>}</div></div>
                <div><strong className="match-group-label missing">Relevant skills not found <span>{match.missingSkills.length}</span></strong><div className="match-chips">{match.missingSkills.length ? match.missingSkills.map((skill) => <span className="match-chip missing" key={skill}>{skill}</span>) : <small>No missing skills found in this comparison.</small>}</div><small className="no-fabrication-note">These are job requirements, not claims about your experience. Add a skill to your resume only if you have it.</small></div>
              </div>
            </>}
          </section>

          <section className="resume-preview-card panel">
            <div className="resume-preview-toolbar">
              <div>
                <span className="resume-step-number">04</span>
                <div>
                  <h2>ATS Template &amp; Preview</h2>
                  <p>Single-column, parser-safe layouts built for applicant tracking systems.</p>
                </div>
              </div>
              <span className="ats-score-pill" title="Structural ATS readiness checks">
                {atsReadiness.passedCount}/{atsReadiness.totalCount} ATS checks
              </span>
            </div>

            <div className="template-select-field">
              <label htmlFor="resume-template-select" className="template-select-label">
                <span>Resume template</span>
                <span className="template-badge-pill">{activeTemplate.badge}</span>
              </label>
              <div className="template-select-wrap">
                <span
                  className="template-select-swatch"
                  style={{ background: activeTemplate.accentHex }}
                  aria-hidden="true"
                />
                <select
                  id="resume-template-select"
                  className="template-select"
                  aria-label="Resume template"
                  value={template}
                  onChange={(event) => selectTemplate(event.target.value as ActiveResumeTemplateId)}
                >
                  {RESUME_TEMPLATES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — {item.badge}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} className="template-select-chevron" aria-hidden="true" />
              </div>
              <p className="template-active-description">{activeTemplate.description}</p>
            </div>

            <div className="ats-checklist-box">
              <div className="ats-checklist-header">
                <strong>ATS readiness ({atsReadiness.score}%)</strong>
                <span>Single-column · Standard headings · Selectable text</span>
              </div>
              <ul className="ats-checklist-grid">
                {atsReadiness.checks.map((item) => (
                  <li key={item.id} className={item.passed ? "is-passed" : "is-missing"} title={item.tip}>
                    <span className="ats-check-dot">{item.passed ? <Check size={11} /> : "!"}</span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <ResumePreview content={content} title={title} template={template} />
            <button type="button" className="button button-primary button-full" onClick={() => void downloadPdf()} disabled={!hasStarted || busy === "export"}><Download size={16} />{busy === "export" ? "Preparing ATS PDF…" : `Download ${activeTemplate.name} A4 PDF`}</button>
            {resumeId && <p className="resume-saved-status"><Check size={13} /> Saved {new Date(savedResumes.find((item) => item._id === resumeId)?.updatedAt || Date.now()).toLocaleDateString()}</p>}
          </section>

          <section className="saved-resumes-panel panel"><div className="panel-heading"><div><h2>Your resumes</h2><p>Saved securely to your account.</p></div><span>{savedResumes.length}</span></div>
            {savedResumes.length ? <ul>{savedResumes.map((resume) => <li key={resume._id}><button onClick={() => void useSavedResume(resume._id)}><FileText size={16} /><span><strong>{resume.title}</strong><small>Edited {new Date(resume.updatedAt).toLocaleDateString()}</small></span><ArrowRight size={15} /></button><button className="delete-resume-button" onClick={() => void deleteSavedResume(resume)} disabled={busy === "delete"} aria-label={`Delete ${resume.title}`}><Trash2 size={15} /></button></li>)}</ul> : <p className="muted-copy">Save a resume to see it here next time.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
};

const ResumeField: React.FC<{ label: string; value: string; onChange: (value: string) => void }> = ({ label, value, onChange }) => (
  <label className="resume-form-field"><span>{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} maxLength={300} /></label>
);

const SectionHeading: React.FC<{ title: string; description: string; icon?: React.ReactNode }> = ({ title, description, icon }) => (
  <div className="resume-section-heading">{icon && <span className="resume-section-icon">{icon}</span>}<div><h3>{title}</h3><p>{description}</p></div></div>
);

interface EntryEditorProps {
  title: string;
  description: string;
  section: EntrySection | `custom:${string}`;
  entries: ResumeEntry[];
  onAdd: (section: EntrySection | `custom:${string}`) => void;
  onUpdate: (section: EntrySection | `custom:${string}`, id: string, field: keyof ResumeEntry, value: string) => void;
  onDelete: (section: EntrySection | `custom:${string}`, id: string) => void;
}

const EntrySectionEditor: React.FC<EntryEditorProps> = ({ title, description, section, entries, onAdd, onUpdate, onDelete }) => (
  <section className="resume-editor-section panel">
    <div className="entry-section-title"><SectionHeading title={title} description={description} /><button className="button button-outline button-small" onClick={() => onAdd(section)}><Plus size={14} />Add entry</button></div>
    {entries.length ? <div className="resume-entry-list">{entries.map((entry, index) => <article className="resume-entry-editor" key={entry.id}>
      <div className="resume-entry-editor-title"><span>{title} {index + 1}</span><button type="button" onClick={() => onDelete(section, entry.id)} aria-label={`Delete ${title} entry ${index + 1}`}><Trash2 size={15} /></button></div>
      <div className="resume-entry-grid">
        <ResumeField label="Title / role" value={entry.title} onChange={(value) => onUpdate(section, entry.id, "title", value)} />
        <ResumeField label="Organization" value={entry.organization} onChange={(value) => onUpdate(section, entry.id, "organization", value)} />
        <ResumeField label="Dates" value={entry.date} onChange={(value) => onUpdate(section, entry.id, "date", value)} />
        <ResumeField label="Location" value={entry.location} onChange={(value) => onUpdate(section, entry.id, "location", value)} />
      </div>
      <label className="resume-form-field"><span>Description / bullet points</span><textarea value={entry.description} rows={4} maxLength={6000} onChange={(event) => onUpdate(section, entry.id, "description", event.target.value)} placeholder="Describe the work you actually did and the outcomes you can support." /></label>
    </article>)}</div> : <p className="resume-section-empty">No entries yet. Add one when you’re ready.</p>}
    <button className="add-resume-entry" onClick={() => onAdd(section)}><Plus size={15} /> Add {title.toLowerCase()}</button>
  </section>
);

const AiReviewPanel: React.FC<{
  configured: boolean;
  model: string;
  busy: boolean;
  suggestions: ReviewSuggestion[];
  getCurrentValue: (suggestion: ReviewSuggestion) => string;
  onImprove: () => void;
  onEdit: (index: number, value: string) => void;
  onReview: (index: number, decision: "accepted" | "rejected") => void;
  hasJobDescription: boolean;
}> = ({ configured, model, busy, suggestions, getCurrentValue, onImprove, onEdit, onReview, hasJobDescription }) => (
  <section className="ai-review-panel panel">
    <div className="ai-review-heading"><span className="ai-heading-icon"><Sparkles size={18} /></span><div><h2>Improve with AI</h2><p>Source-grounded rewrites for your resume and target role.</p></div></div>
    {!configured && <div className="ai-config-notice"><Lightbulb size={16} /><span>AI is not configured. Add <code>AI_API_KEY</code> to the backend environment to enable suggestions. Your resume editor and PDF tools work without it.</span></div>}
    <div className="ai-action-row"><span>{configured ? `Suggestions stay separate until you accept them${model ? ` · ${model}` : ""}` : "No content is sent to an AI provider until configured and requested."}</span><button type="button" className="button button-primary" onClick={onImprove} disabled={!configured || !hasJobDescription || busy}>{busy ? <><LoaderCircle className="spin" size={16} />Analyzing…</> : <><Sparkles size={16} />Improve my resume with AI</>}</button></div>
    {configured && !hasJobDescription && <p className="field-note">Choose or paste a job description to request relevant suggestions.</p>}
    {suggestions.length > 0 && <div className="ai-suggestions-list"><h3>Review suggestions individually</h3>{suggestions.map((suggestion, index) => {
      const current = getCurrentValue(suggestion);
      const stale = current !== suggestion.originalText;
      return <article className={`ai-suggestion-card ${suggestion.state}`} key={`${suggestion.section}-${suggestion.entryId}-${index}`}>
        <div className="suggestion-topline"><span>{sectionTitle(suggestion.section, [])}</span><span>{suggestion.state === "pending" ? "Needs your review" : suggestion.state === "accepted" ? "Accepted" : "Declined"}</span></div>
        <p className="suggestion-reason">{suggestion.reason}</p>
        <div className="suggestion-comparison"><div><small>Your current text</small><p>{suggestion.originalText}</p></div><label><small>Suggested wording · editable</small><textarea rows={4} value={suggestion.editedText} disabled={suggestion.state !== "pending"} onChange={(event) => onEdit(index, event.target.value)} /></label></div>
        {stale && suggestion.state === "pending" && <p className="suggestion-conflict">The resume text changed after this suggestion. Request a new suggestion to review the latest version.</p>}
        {suggestion.state === "pending" && <div className="suggestion-actions"><button type="button" className="button button-outline button-small" onClick={() => onReview(index, "rejected")}><X size={14} />Decline</button><button type="button" className="button button-primary button-small" onClick={() => onReview(index, "accepted")} disabled={stale || !suggestion.editedText.trim()}><Check size={14} />Accept suggestion</button></div>}
      </article>;
    })}</div>}
    {suggestions.length === 0 && configured && !busy && <p className="ai-empty-copy">No suggestions generated yet. Your original content will not be changed automatically.</p>}
  </section>
);

const ResumePreview: React.FC<{ content: ResumeContent; title: string; template: ActiveResumeTemplateId }> = ({ content, title, template }) => {
  const spec = getResumeTemplate(template);
  const order = content.sectionOrder.length ? content.sectionOrder : ["summary", "experience", "projects", "education", "skills", "certifications", "achievements"];
  const contactLine = [content.personal.email, content.personal.phone, content.personal.location, content.personal.linkedin, content.personal.portfolio]
    .map((item) => item.trim())
    .filter(Boolean)
    .join("  |  ");

  return (
    <div
      className={`resume-paper ${spec.id}${spec.compact ? " is-compact" : ""}`}
      style={{
        fontFamily: spec.previewFont,
        ["--resume-accent" as string]: spec.accentHex,
        ["--resume-muted" as string]: spec.mutedHex,
      }}
    >
      <header className={`align-${spec.headerAlign}${spec.doubleHeaderRule ? " double-rule" : ""}`}>
        <h2>{content.personal.name || title}</h2>
        <div>{contactLine || "Your contact details appear here"}</div>
      </header>
      {order.map((section) => {
        if (section === "summary" && content.summary.trim()) {
          return <section key={section}><h3>{ATS_SECTION_HEADINGS.summary}</h3><p>{content.summary}</p></section>;
        }
        if (section === "skills" && content.skills.length) {
          return <section key={section}><h3>{ATS_SECTION_HEADINGS.skills}</h3><p>{content.skills.join(spec.pdf.skillsSeparator)}</p></section>;
        }
        if (section.startsWith("custom:")) {
          const custom = content.customSections.find((item) => `custom:${item.id}` === section);
          return custom?.entries.length ? (
            <section key={section}>
              <h3>{custom.title}</h3>
              {custom.entries.map((entry) => <PreviewEntry entry={entry} dateMonospace={spec.dateMonospace} key={entry.id} />)}
            </section>
          ) : null;
        }
        if (!(section in sectionTitles)) return null;
        const entries = content[section as EntrySection];
        return entries.length ? (
          <section key={section}>
            <h3>{ATS_SECTION_HEADINGS[section] || sectionTitles[section as EntrySection]}</h3>
            {entries.map((entry) => <PreviewEntry entry={entry} dateMonospace={spec.dateMonospace} key={entry.id} />)}
          </section>
        ) : null;
      })}
    </div>
  );
};

const PreviewEntry: React.FC<{ entry: ResumeEntry; dateMonospace?: boolean }> = ({ entry, dateMonospace }) => {
  const bullets = entry.description
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•●▪◦*-]\s*/, "").trim())
    .filter(Boolean);
  const orgLine = [entry.organization, entry.location].map((item) => item.trim()).filter(Boolean).join(" — ");

  return (
    <div className="resume-preview-entry">
      <div className="resume-preview-entry-top">
        <strong>{entry.title || entry.organization || "Untitled entry"}</strong>
        {entry.date && <time className={dateMonospace ? "is-mono" : ""}>{entry.date}</time>}
      </div>
      {orgLine && orgLine !== entry.title && <small className="resume-preview-org">{orgLine}</small>}
      {bullets.length > 0 && (
        <ul className="resume-preview-bullets">
          {bullets.map((line, index) => <li key={index}>{line}</li>)}
        </ul>
      )}
    </div>
  );
};

const sectionTitle = (key: string, customSections: Array<{ id: string; title: string }>): string => {
  if (key === "summary") return "Professional summary";
  if (key === "skills") return "Technical skills";
  if (key in sectionTitles) return sectionTitles[key as EntrySection];
  if (key.startsWith("custom:")) return customSections.find((section) => `custom:${section.id}` === key)?.title || "Custom section";
  return key;
};
