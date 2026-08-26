import axios, { AxiosError } from "axios";
import { Job, Settings, ApiResponse } from "../types";
import { JobStatus } from "../constants/status";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 20000,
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
    const customError = new Error(message);
    return Promise.reject(customError);
  }
);

/**
 * Fetch list of saved jobs with optional filters and sorting.
 */
export const getJobs = async (params?: {
  status?: string;
  search?: string;
  skill?: string;
  sort?: string;
}): Promise<Job[]> => {
  const res = await apiClient.get<ApiResponse<Job[]>>("/jobs", { params });
  return res.data.data || [];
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
 * Manually trigger background sync scrape.
 */
export const triggerSync = async (payload?: {
  role?: string;
  location?: string;
}): Promise<{ started: boolean; role?: string; location?: string }> => {
  const res = await apiClient.post<
    ApiResponse<{ started: boolean; role?: string; location?: string }>
  >("/sync", payload || {});
  return res.data.data || { started: true };
};
