import mongoose, { Schema, Document } from "mongoose";
import { DEFAULT_ROLE, DEFAULT_LOCATION, DEFAULT_SKILLS } from "../constants/defaults";

export interface ISettings extends Document {
  role: string;
  location: string;
  skills: string[];
  createdAt: Date;
  updatedAt: Date;
}

const SettingsSchema = new Schema<ISettings>(
  {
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
  },
  { timestamps: true }
);

export default mongoose.model<ISettings>("Settings", SettingsSchema);
