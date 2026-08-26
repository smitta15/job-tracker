import cron from "node-cron";
import { jobFetcherService } from "./services/jobFetcher.service";

let isRunning = false;

/**
 * Executes a job synchronization run with concurrency protection.
 */
export const runSyncJob = async (options?: { role?: string; location?: string }): Promise<boolean> => {
  if (isRunning) {
    console.log("[Sync] Sync already running, skipping this tick");
    return false;
  }

  isRunning = true;
  console.log("[Sync] Starting job synchronization run...");

  try {
    await jobFetcherService.syncJobs(options);
    console.log("[Sync] Job synchronization completed successfully.");
  } catch (err: any) {
    console.error(`[Sync] Job synchronization encountered an error: ${err.message}`);
  } finally {
    isRunning = false;
  }

  return true;
};

/**
 * Initializes the background cron scheduler.
 */
export const startCron = (): void => {
  const schedule = process.env.CRON_SCHEDULE || "0 * * * *";
  console.log(`[Cron] Initializing cron job with schedule: ${schedule}`);

  cron.schedule(schedule, async () => {
    console.log("[Cron] Cron trigger fired.");
    await runSyncJob();
  });

  // Run one immediate sync on startup so the database isn't empty
  setTimeout(async () => {
    console.log("[Cron] Running initial startup synchronization...");
    await runSyncJob();
  }, 1000);
};
