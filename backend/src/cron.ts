import cron from "node-cron";
import { jobFetcherService, SyncSummary } from "./services/jobFetcher.service";
import Settings from "./models/Settings";

let isScheduledRunRunning = false;
const runningUsers = new Set<string>();

/**
 * Executes sync jobs independently per user so one slow user cannot block another.
 */
export const runSyncJob = async (
  options?: { role?: string; location?: string; userId?: string }
): Promise<SyncSummary | false> => {
  if (options?.userId) return runUserSync(options);
  if (isScheduledRunRunning) {
    console.log("[Sync] Scheduled sync already running, skipping this tick");
    return false;
  }

  isScheduledRunRunning = true;
  const aggregate: SyncSummary = { processed: 0, providersUpdated: [], providersSkipped: [] };
  try {
    const settings = await Settings.find({}).select("userId role location");
    for (const setting of settings) {
      try {
        const result = await runUserSync({
          role: "",
          location: setting.location,
          userId: String(setting.userId),
        });
        if (!result) continue;
        aggregate.processed += result.processed;
        aggregate.providersUpdated = [...new Set([...aggregate.providersUpdated, ...result.providersUpdated])];
        aggregate.providersSkipped = [...new Set([...aggregate.providersSkipped, ...result.providersSkipped])];
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[Sync] Scheduled sync failed for a user: ${message}`);
      }
    }
    console.log("[Sync] Scheduled job synchronization completed.");
    return aggregate;
  } finally {
    isScheduledRunRunning = false;
  }
};

const runUserSync = async (
  options: { role?: string; location?: string; userId?: string }
): Promise<SyncSummary | false> => {
  if (!options.userId) throw new Error("User ID is required for a sync");
  if (runningUsers.has(options.userId)) {
    console.log("[Sync] Sync already running for this user, skipping");
    return false;
  }
  runningUsers.add(options.userId);
  try {
    return await jobFetcherService.syncJobs(options);
  } finally {
    runningUsers.delete(options.userId);
  }
};

/**
 * Initializes the background cron scheduler.
 */
export const startCron = (): void => {
  const schedule = process.env.CRON_SCHEDULE || "0 */6 * * *";
  console.log(`[Cron] Initializing cron job with schedule: ${schedule}`);

  cron.schedule(schedule, async () => {
    console.log("[Cron] Cron trigger fired.");
    try {
      await runSyncJob();
    } catch (err) {
      console.error("[Cron] Scheduled sync failed:", err);
    }
  });

  // Run one immediate sync on startup so the database isn't empty
  setTimeout(async () => {
    console.log("[Cron] Running initial startup synchronization...");
    try {
      await runSyncJob();
    } catch (err) {
      console.error("[Sync] Initial sync failed:", err);
    }
  }, 1000);
};
