import mongoose, { Schema, Document } from "mongoose";
import { JOB_STATUSES, JobStatus } from "../constants/status";

export interface IStatusHistory {
  status: JobStatus;
  changedAt: Date;
  note: string;
}

export interface IJob extends Document {
  userId: mongoose.Types.ObjectId;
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
  statusHistory: IStatusHistory[];
  notes: string;
  appliedAt: Date | null;
  deadline: Date | null;
  followUpAt: Date | null;
  contactName: string;
  contactEmail: string;
  interviewAt: Date | null;
  resumeName: string;
  resumeUrl: string;
  coverLetterName: string;
  coverLetterUrl: string;
  documents: Array<{ name: string; url: string; uploadedAt: Date }>;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  seniority: string;
  remote: boolean;
  isSaved: boolean;
  savedAt: Date | null;
  isActive: boolean;
  lastSeenAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const StatusHistorySchema = new Schema<IStatusHistory>(
  {
    status: {
      type: String,
      enum: JOB_STATUSES,
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      default: "",
    },
  },
  { _id: false }
);

const JobSchema = new Schema<IJob>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    provider: {
      type: String,
      required: true,
    },
    providerJobId: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    company: {
      type: String,
      default: "",
      trim: true,
    },
    companyLogo: {
      type: String,
      default: "",
    },
    location: {
      type: String,
      default: "",
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    jobUrl: {
      type: String,
      default: "",
    },
    canonicalUrl: {
      type: String,
      default: undefined,
    },
    externalApplicationUrl: {
      type: String,
      default: "",
    },
    employmentType: {
      type: String,
      default: "",
    },
    searchedRole: {
      type: String,
      default: "",
      trim: true,
    },
    postedAt: {
      type: String,
      default: "",
    },
    roleScore: {
      type: Number,
      default: 0,
    },
    skillScore: {
      type: Number,
      default: 0,
    },
    experienceScore: {
      type: Number,
      default: null,
    },
    educationScore: {
      type: Number,
      default: null,
    },
    employmentScore: {
      type: Number,
      default: null,
    },
    matchScore: {
      type: Number,
      default: 0,
      index: true,
    },
    matchedSkills: {
      type: [String],
      default: () => [],
    },
    missingSkills: {
      type: [String],
      default: () => [],
    },
    status: {
      type: String,
      enum: JOB_STATUSES,
      default: "NEW",
      index: true,
    },
    statusHistory: {
      type: [StatusHistorySchema],
      default: () => [],
    },
    notes: {
      type: String,
      default: "",
      maxlength: 5000,
    },
    appliedAt: {
      type: Date,
      default: null,
    },
    deadline: { type: Date, default: null },
    followUpAt: { type: Date, default: null },
    contactName: { type: String, default: "", maxlength: 120 },
    contactEmail: { type: String, default: "", maxlength: 160 },
    interviewAt: { type: Date, default: null },
    resumeName: { type: String, default: "" },
    resumeUrl: { type: String, default: "" },
    coverLetterName: { type: String, default: "" },
    coverLetterUrl: { type: String, default: "" },
    documents: {
      type: [{ name: String, url: String, uploadedAt: { type: Date, default: Date.now } }],
      default: () => [],
    },
    salaryMin: { type: Number, default: null },
    salaryMax: { type: Number, default: null },
    salaryCurrency: { type: String, default: "" },
    seniority: { type: String, default: "" },
    remote: { type: Boolean, default: false },
    isSaved: { type: Boolean, default: false, index: true },
    savedAt: { type: Date, default: null },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

JobSchema.index(
  { userId: 1, provider: 1, providerJobId: 1 },
  { unique: true }
);
JobSchema.index(
  { userId: 1, canonicalUrl: 1 },
  { unique: true, partialFilterExpression: { canonicalUrl: { $type: "string" } } }
);

export default mongoose.model<IJob>("Job", JobSchema);
