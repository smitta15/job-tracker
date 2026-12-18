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
  canonicalUrl: string;
  externalApplicationUrl: string;
  employmentType: string;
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
  createdAt: string;
  updatedAt: string;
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
  provider: string;
  title: string;
  company: string;
  companyLogo: string;
  location: string;
  description: string;
  jobUrl: string;
  externalApplicationUrl: string;
  employmentType?: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string;
  seniority?: string;
  remote?: boolean;
  postedAt: string;
  matchScore?: number;
}

export interface JobProvider {
  name: string;
  minimumSyncIntervalMs?: number;
  isConfigured(): boolean;
  searchJobs(params: { role: string; location: string }): Promise<RawJob[]>;
}
