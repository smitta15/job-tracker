export const JOB_STATUSES = [
  "NEW",
  "APPLIED",
  "ONLINE_ASSIGNMENT",
  "INTERVIEW",
  "HR_ROUND",
  "SELECTED",
  "REJECTED",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export const STATUS_LABELS: Record<JobStatus, string> = {
  NEW: "New Job",
  APPLIED: "Applied",
  ONLINE_ASSIGNMENT: "Online Assignment",
  INTERVIEW: "Selected for Interview",
  HR_ROUND: "Selected for HR Round",
  SELECTED: "Selected",
  REJECTED: "Rejected",
};

export const STATUS_COLORS: Record<JobStatus, string> = {
  NEW: "#64748b",
  APPLIED: "#2563eb",
  ONLINE_ASSIGNMENT: "#7c3aed",
  INTERVIEW: "#ea580c",
  HR_ROUND: "#0891b2",
  SELECTED: "#16a34a",
  REJECTED: "#dc2626",
};

// SELECTED and REJECTED are the two terminal outcomes of the same final stage.
export const PIPELINE_STAGES: JobStatus[] = [
  "NEW",
  "APPLIED",
  "ONLINE_ASSIGNMENT",
  "INTERVIEW",
  "HR_ROUND",
];

export const TERMINAL_STATUSES: JobStatus[] = ["SELECTED", "REJECTED"];
