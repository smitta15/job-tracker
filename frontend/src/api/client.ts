import axios, { AxiosError } from "axios";
import {
  Job,
  JobTimeframeCounts,
  Settings,
  ApiResponse,
  ResumeContent,
  ResumeJobContext,
  ResumeSuggestion,
  SavedResume,
  GeneratedResumeResponse,
} from "../types";
import { JobStatus } from "../constants/status";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 45000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse>) => {
    if (!error.response) {
      // Network error or backend server down
      const customError = new Error(
        "Backend server unreachable — is the backend running on port 4000?"
      );
      return Promise.reject(customError);
    }

    const message =
      error.response.data?.message ||
      error.message ||
      `Request failed with status code ${error.response.status}`;
    error.message = message;
    return Promise.reject(error);
  }
);

/**
 * Fetch list of saved jobs with optional filters and sorting.
 */
export interface JobListResult {
  jobs: Job[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export const getJobs = async (params?: {
  status?: string;
  search?: string;
  skill?: string;
  sort?: string;
  page?: number;
  limit?: number;
  location?: string;
  employmentType?: string;
  remote?: boolean;
  seniority?: string;
  salaryMin?: number;
  saved?: boolean;
  timeframe?: string;
}): Promise<JobListResult> => {
  const res = await apiClient.get<ApiResponse<Job[]> & { pagination?: JobListResult["pagination"] }>("/jobs", { params });
  return {
    jobs: res.data.data || [],
    pagination: res.data.pagination || { page: 1, limit: 20, total: 0, pages: 0 },
  };
};

/**
 * Fetch pipeline stats count per status.
 */
export const getJobStats = async (): Promise<Record<JobStatus, number>> => {
  const res = await apiClient.get<ApiResponse<Record<JobStatus, number>>>("/jobs/stats");
  return (
    res.data.data || {
      NEW: 0,
      APPLIED: 0,
      ONLINE_ASSIGNMENT: 0,
      INTERVIEW: 0,
      HR_ROUND: 0,
      SELECTED: 0,
      REJECTED: 0,
    }
  );
};

export const getJobTimeframeCounts = async (): Promise<JobTimeframeCounts> => {
  const res = await apiClient.get<ApiResponse<JobTimeframeCounts>>("/jobs/timeframes");
  return (
    res.data.data || {
      today: 0,
      "3d": 0,
      "7d": 0,
      "14d": 0,
      "30d": 0,
      all: 0,
    }
  );
};

/**
 * Fetch a single job by ID.
 */
export const getJob = async (id: string): Promise<Job> => {
  const res = await apiClient.get<ApiResponse<Job>>(`/jobs/${id}`);
  if (!res.data.data) throw new Error("Job not found");
  return res.data.data;
};

/**
 * Update application pipeline status for a job.
 */
export const updateJobStatus = async (
  id: string,
  status: JobStatus,
  note?: string
): Promise<Job> => {
  const res = await apiClient.patch<ApiResponse<Job>>(`/jobs/${id}/status`, {
    status,
    note,
  });
  if (!res.data.data) throw new Error("Failed to update status");
  return res.data.data;
};

export const setJobSaved = async (id: string, saved: boolean): Promise<Job> => {
  const res = await apiClient.patch<ApiResponse<Job>>(`/jobs/${id}/saved`, { saved });
  if (!res.data.data) throw new Error("Failed to update saved job");
  return res.data.data;
};

export const updateJobApplication = async (
  id: string,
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
): Promise<Job> => {
  const res = await apiClient.patch<ApiResponse<Job>>(`/jobs/${id}`, payload);
  if (!res.data.data) throw new Error("Failed to update application details");
  return res.data.data;
};

export const uploadJobDocument = async (id: string, file: File): Promise<{ id: string; name: string; downloadUrl: string }> => {
  const formData = new FormData();
  formData.append("file", file);
  const res = await apiClient.post<ApiResponse<{ id: string; name: string; downloadUrl: string }>>(
    `/jobs/${id}/documents`,
    formData
  );
  if (!res.data.data) throw new Error("Failed to upload document");
  return res.data.data;
};

/**
 * Delete a job posting.
 */
export const deleteJob = async (id: string): Promise<{ deleted: boolean }> => {
  const res = await apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/jobs/${id}`);
  return res.data.data || { deleted: true };
};

/**
 * Fetch current user settings (role, location, skills).
 */
export const getSettings = async (): Promise<Settings> => {
  const res = await apiClient.get<ApiResponse<Settings>>("/settings");
  if (!res.data.data) throw new Error("Failed to load settings");
  return res.data.data;
};

/**
 * Update user settings.
 */
export const updateSettings = async (payload: {
  role: string;
  location: string;
  skills?: string[];
  experienceYears?: number | null;
  education?: string;
  employmentType?: string;
}): Promise<Settings> => {
  const res = await apiClient.post<ApiResponse<Settings>>("/settings", payload);
  if (!res.data.data) throw new Error("Failed to update settings");
  return res.data.data;
};

/**
 * Fetch current user skills array.
 */
export const getSkills = async (): Promise<string[]> => {
  const res = await apiClient.get<ApiResponse<{ skills: string[] }>>("/skills");
  return res.data.data?.skills || [];
};

/**
 * Add a skill to the user's skill list.
 */
export const addSkill = async (skill: string): Promise<string[]> => {
  const res = await apiClient.post<ApiResponse<{ skills: string[] }>>("/skills", {
    skill,
  });
  return res.data.data?.skills || [];
};

/**
 * Remove a skill from the user's skill list.
 * Properly encodes URL components (handles special skills like 'Next.js' and 'C++').
 */
export const removeSkill = async (skill: string): Promise<string[]> => {
  const encoded = encodeURIComponent(skill);
  const res = await apiClient.delete<ApiResponse<{ skills: string[] }>>(`/skills/${encoded}`);
  return res.data.data?.skills || [];
};

/**
 * Fetch fresh postings from configured job providers.
 */
export const triggerSync = async (payload?: {
  role?: string;
  location?: string;
}): Promise<{
  started: boolean;
  completed: boolean;
  processed: number;
  providersUpdated: string[];
  providersSkipped: string[];
  role?: string;
  location?: string;
}> => {
  const res = await apiClient.post<
    ApiResponse<{
      started: boolean;
      completed: boolean;
      processed: number;
      providersUpdated: string[];
      providersSkipped: string[];
      role?: string;
      location?: string;
    }>
  >("/sync", payload || {});
  return res.data.data || {
    started: false,
    completed: false,
    processed: 0,
    providersUpdated: [],
    providersSkipped: [],
  };
};

export interface SyncHistoryEntry {
  _id: string;
  startedAt: string;
  completedAt: string | null;
  provider: string;
  success: boolean;
  listingsFound: number;
  listingsProcessed: number;
  error: string;
}

export const getSyncHistory = async (): Promise<SyncHistoryEntry[]> => {
  const res = await apiClient.get<ApiResponse<SyncHistoryEntry[]>>("/sync/history");
  return res.data.data || [];
};

export const getResumes = async (): Promise<SavedResume[]> => {
  const res = await apiClient.get<ApiResponse<SavedResume[]>>("/resumes");
  return res.data.data || [];
};

export const getResume = async (id: string): Promise<SavedResume> => {
  const res = await apiClient.get<ApiResponse<SavedResume>>(`/resumes/${id}`);
  if (!res.data.data) throw new Error("Resume not found");
  return res.data.data;
};

export const saveResume = async (
  payload: { title: string; content: ResumeContent; jobContext: ResumeJobContext | null },
  id?: string
): Promise<SavedResume> => {
  const res = id
    ? await apiClient.put<ApiResponse<SavedResume>>(`/resumes/${id}`, payload)
    : await apiClient.post<ApiResponse<SavedResume>>("/resumes", payload);
  if (!res.data.data) throw new Error("Failed to save resume");
  return res.data.data;
};

export const deleteResume = async (id: string): Promise<void> => {
  await apiClient.delete(`/resumes/${id}`);
};

export const getAiStatus = async (): Promise<{ configured: boolean; model: string }> => {
  const res = await apiClient.get<ApiResponse<{ configured: boolean; model: string }>>("/resumes/ai/status");
  return res.data.data || { configured: false, model: "" };
};

export const improveResume = async (
  content: ResumeContent,
  jobDescription: string,
  jobTitle?: string,
  jobCompany?: string
): Promise<{ suggestions: ResumeSuggestion[]; model: string }> => {
  const res = await apiClient.post<ApiResponse<{ suggestions: ResumeSuggestion[]; model: string }>>(
    "/resumes/improve",
    { content, jobDescription, jobTitle, jobCompany },
    { timeout: 35000 }
  );
  if (!res.data.data) throw new Error("The AI did not return resume suggestions");
  return res.data.data;
};

export const generateTailoredResume = async (
  content: ResumeContent,
  jobContext: ResumeJobContext
): Promise<GeneratedResumeResponse> => {
  const res = await apiClient.post<ApiResponse<GeneratedResumeResponse>>(
    "/resumes/generate",
    { content, jobContext },
    { timeout: 35000 }
  );
  if (!res.data.data) throw new Error("Could not generate a tailored resume for this job");
  return res.data.data;
};

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
}

export const getCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    const res = await apiClient.get<ApiResponse<AuthUser>>("/auth/me");
    return res.data.data || null;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return null;
    throw error;
  }
};

export const register = async (payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthUser> => {
  const res = await apiClient.post<ApiResponse<{ user: AuthUser }>>("/auth/register", payload);
  if (!res.data.data) throw new Error("Registration failed");
  localStorage.removeItem("job_tracker_token");
  return res.data.data.user;
};

export const login = async (payload: { email: string; password: string }): Promise<AuthUser> => {
  const res = await apiClient.post<ApiResponse<{ user: AuthUser }>>("/auth/login", payload);
  if (!res.data.data) throw new Error("Login failed");
  localStorage.removeItem("job_tracker_token");
  return res.data.data.user;
};

export const logout = async (): Promise<void> => {
  await apiClient.post("/auth/logout");
  localStorage.removeItem("job_tracker_token");
};
