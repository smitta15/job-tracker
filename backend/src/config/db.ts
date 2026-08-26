import mongoose from "mongoose";

export const connectDB = async (): Promise<void> => {
  const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/job-tracker";
  try {
    await mongoose.connect(mongoUri);
    console.log(`[DB] Connected to MongoDB at ${mongoUri}`);
  } catch (err: any) {
    console.error(`[DB] MongoDB connection error: ${err.message}`);
    process.exit(1);
  }
};
