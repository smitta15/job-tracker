import dotenv from "dotenv";
dotenv.config();

import app from "./app";
import { connectDB } from "./config/db";
import { startCron } from "./cron";

const PORT = Number(process.env.PORT) || 4000;

const startServer = async (): Promise<void> => {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error("JWT_SECRET must contain at least 32 characters");
    }
    if (process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "true") {
      throw new Error("COOKIE_SECURE=true is required in production");
    }
    // 1. Connect to MongoDB
    await connectDB();

    // 2. Initialize Cron Job (after DB connects)
    startCron();

    // 3. Start Express server
    app.listen(PORT, () => {
      console.log(`[Server] Job Application Tracker backend running on port ${PORT}`);
      console.log(`[Server] Health check: http://localhost:${PORT}/api/health`);
    });
  } catch (err: any) {
    console.error(`[Server] Fatal startup error: ${err.message}`);
    process.exit(1);
  }
};

startServer();
