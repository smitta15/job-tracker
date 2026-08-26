import mongoose, { Schema, Document } from "mongoose";
import { JOB_STATUSES, JobStatus } from "../constants/status";

export interface IStatusHistory {
  status: JobStatus;
  changedAt: Date;
  note: string;
}

export interface IJob extends Document {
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
  statusHistory: IStatusHistory[];
  appliedAt: Date | null;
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
    linkedinJobId: {
      type: String,
      required: true,
      unique: true,
      index: true,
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
    externalApplicationUrl: {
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
    appliedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model<IJob>("Job", JobSchema);
