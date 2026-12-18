import mongoose, { Schema, Document } from "mongoose";
import { DEFAULT_ROLE, DEFAULT_LOCATION, DEFAULT_SKILLS } from "../constants/defaults";

export interface ISettings extends Document {
  userId: mongoose.Types.ObjectId;
  role: string;
  location: string;
  skills: string[];
  experienceYears: number | null;
  education: string;
  employmentType: string;
  providerSyncAt: Map<string, Date>;
  createdAt: Date;
  updatedAt: Date;
}

const SettingsSchema = new Schema<ISettings>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    role: {
      type: String,
      required: true,
      trim: true,
      default: DEFAULT_ROLE,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      default: DEFAULT_LOCATION,
    },
    skills: {
      type: [String],
      default: () => [...DEFAULT_SKILLS],
    },
    experienceYears: {
      type: Number,
      default: null,
      min: 0,
      max: 60,
    },
    education: {
      type: String,
      default: "",
      trim: true,
      maxlength: 120,
    },
    employmentType: {
      type: String,
      default: "",
      trim: true,
      enum: ["", "full_time", "part_time", "contract", "internship"],
    },
    providerSyncAt: {
      type: Map,
      of: Date,
      default: () => new Map(),
    },
  },
  { timestamps: true }
);

export default mongoose.model<ISettings>("Settings", SettingsSchema);
