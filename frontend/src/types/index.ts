import { JobStatus } from "../constants/status";

export interface StatusHistoryItem {
  status: JobStatus;
  changedAt: string;
  note: string;
}

export interface Job {
  _id: string;
  provider: string;
  providerJobId: string;
  title: string;
  company: string;
  companyLogo: string;
  location: string;
  description: string;
  jobUrl: string;
  externalApplicationUrl: string;
  employmentType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  seniority: string;
  remote: boolean;
  searchedRole: string;
  postedAt: string;
  roleScore: number;
  skillScore: number;
  experienceScore: number | null;
  educationScore: number | null;
  employmentScore: number | null;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  status: JobStatus;
  statusHistory: StatusHistoryItem[];
  notes: string;
  appliedAt: string | null;
  isActive: boolean;
  lastSeenAt: string | null;
  deadline: string | null;
  followUpAt: string | null;
  contactName: string;
  contactEmail: string;
  interviewAt: string | null;
  resumeName: string;
  resumeUrl: string;
  coverLetterName: string;
  coverLetterUrl: string;
  isSaved: boolean;
  savedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type JobTimeframe = "today" | "3d" | "7d" | "14d" | "30d";

export interface JobTimeframeCounts {
  today: number;
  "3d": number;
  "7d": number;
  "14d": number;
  "30d": number;
  all: number;
}

export type ResumeTemplateId =
  | "ats-classic"
  | "ats-modern"
  | "ats-executive"
  | "ats-minimal"
  | "ats-technical"
  | "classic"
  | "modern";

export interface ResumeEntry {
  id: string;
  title: string;
  organization: string;
  date: string;
  location: string;
  description: string;
}

export interface ResumeContent {
  personal: {
    name: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    portfolio: string;
  };
  summary: string;
  skills: string[];
  education: ResumeEntry[];
  projects: ResumeEntry[];
  experience: ResumeEntry[];
  certifications: ResumeEntry[];
  achievements: ResumeEntry[];
  customSections: Array<{ id: string; title: string; entries: ResumeEntry[] }>;
  sectionOrder: string[];
  template?: ResumeTemplateId;
}

export interface ResumeJobContext {
  jobId: string;
  title: string;
  company: string;
  description: string;
}

export interface SavedResume {
  _id: string;
  title: string;
  content: ResumeContent;
  jobContext: ResumeJobContext | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeSuggestion {
  section: string;
  entryId: string | null;
  field: "summary" | "description";
  originalText: string;
  suggestedText: string;
  reason: string;
}

export interface GeneratedResumeResponse {
  content: ResumeContent;
  highlightedSkills: string[];
  tailoringNotes: string;
  jobTitle: string;
  jobCompany: string;
  jobDescription: string;
  usedAi: boolean;
  model: string;
}

export interface Settings {
  _id?: string;
  role: string;
  location: string;
  skills: string[];
  experienceYears: number | null;
  education: string;
  employmentType: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
}

export interface RawJob {
  id: string;
  title: string;
  company: string;
  companyLogo: string;
  location: string;
  description: string;
  jobUrl: string;
  externalApplicationUrl: string;
  postedAt: string;
  matchScore?: number;
}

export interface JobProvider {
  name: string;
  searchJobs(params: { role: string; location: string; start: number }): Promise<RawJob[]>;
  enrichJob(job: RawJob): Promise<RawJob>;
}
