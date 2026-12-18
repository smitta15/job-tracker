import mongoose, { Schema, Document } from "mongoose";

export interface ISyncRun extends Document {
  userId: mongoose.Types.ObjectId;
  startedAt: Date;
  completedAt: Date | null;
  provider: string;
  success: boolean;
  listingsFound: number;
  listingsProcessed: number;
  error: string;
}

const SyncRunSchema = new Schema<ISyncRun>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  startedAt: { type: Date, default: Date.now, index: true },
  completedAt: { type: Date, default: null },
  provider: { type: String, required: true },
  success: { type: Boolean, default: false },
  listingsFound: { type: Number, default: 0 },
  listingsProcessed: { type: Number, default: 0 },
  error: { type: String, default: "" },
});

export default mongoose.model<ISyncRun>("SyncRun", SyncRunSchema);
