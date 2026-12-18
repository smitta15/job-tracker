import mongoose, { Document, Schema } from "mongoose";

export interface IResumeEntry {
  id: string;
  title: string;
  organization: string;
  date: string;
  location: string;
  description: string;
}

export interface IResumeContent {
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
  education: IResumeEntry[];
  projects: IResumeEntry[];
  experience: IResumeEntry[];
  certifications: IResumeEntry[];
  achievements: IResumeEntry[];
  customSections: Array<{ id: string; title: string; entries: IResumeEntry[] }>;
  sectionOrder: string[];
  template?: string;
}

export interface IResumeJobContext {
  jobId: string;
  title: string;
  company: string;
  description: string;
}

export interface IResume extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  content: IResumeContent;
  jobContext: IResumeJobContext | null;
  createdAt: Date;
  updatedAt: Date;
}

const ResumeSchema = new Schema<IResume>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    content: { type: Schema.Types.Mixed, required: true },
    jobContext: {
      type: new Schema<IResumeJobContext>(
        {
          jobId: { type: String, default: "" },
          title: { type: String, default: "", maxlength: 180 },
          company: { type: String, default: "", maxlength: 160 },
          description: { type: String, default: "", maxlength: 50000 },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  { timestamps: true }
);

ResumeSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.model<IResume>("Resume", ResumeSchema);
