import { JobStatus } from "../constants/status";

export interface StatusHistoryItem {
  status: JobStatus;
  changedAt: string;
  note: string;
}

export interface Job {
  _id: string;
  linkedinJobId: string;
  title: string;
  company: string;
  companyLogo: string;
  location: string;
  description: string;
  jobUrl: string;
  externalApplicationUrl: string;
  searchedRole: string;
  postedAt: string;
  roleScore: number;
  skillScore: number;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  status: JobStatus;
  statusHistory: StatusHistoryItem[];
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  _id?: string;
  role: string;
  location: string;
  skills: string[];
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
