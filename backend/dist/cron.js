"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startCron = exports.runSyncJob = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const jobFetcher_service_1 = require("./services/jobFetcher.service");
const Settings_1 = __importDefault(require("./models/Settings"));
let isScheduledRunRunning = false;
const runningUsers = new Set();
/**
 * Executes sync jobs independently per user so one slow user cannot block another.
 */
const runSyncJob = async (options) => {
    if (options?.userId)
        return runUserSync(options);
    if (isScheduledRunRunning) {
        console.log("[Sync] Scheduled sync already running, skipping this tick");
        return false;
    }
    isScheduledRunRunning = true;
    const aggregate = { processed: 0, providersUpdated: [], providersSkipped: [] };
    try {
        const settings = await Settings_1.default.find({}).select("userId role location");
        for (const setting of settings) {
            try {
                const result = await runUserSync({
                    role: "",
                    location: setting.location,
                    userId: String(setting.userId),
                });
                if (!result)
                    continue;
                aggregate.processed += result.processed;
                aggregate.providersUpdated = [...new Set([...aggregate.providersUpdated, ...result.providersUpdated])];
                aggregate.providersSkipped = [...new Set([...aggregate.providersSkipped, ...result.providersSkipped])];
            }
            catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                console.error(`[Sync] Scheduled sync failed for a user: ${message}`);
            }
        }
        console.log("[Sync] Scheduled job synchronization completed.");
        return aggregate;
    }
    finally {
        isScheduledRunRunning = false;
    }
};
exports.runSyncJob = runSyncJob;
const runUserSync = async (options) => {
    if (!options.userId)
        throw new Error("User ID is required for a sync");
    if (runningUsers.has(options.userId)) {
        console.log("[Sync] Sync already running for this user, skipping");
        return false;
    }
    runningUsers.add(options.userId);
    try {
        return await jobFetcher_service_1.jobFetcherService.syncJobs(options);
    }
    finally {
        runningUsers.delete(options.userId);
    }
};
/**
 * Initializes the background cron scheduler.
 */
const startCron = () => {
    const schedule = process.env.CRON_SCHEDULE || "0 */6 * * *";
    console.log(`[Cron] Initializing cron job with schedule: ${schedule}`);
    node_cron_1.default.schedule(schedule, async () => {
        console.log("[Cron] Cron trigger fired.");
        try {
            await (0, exports.runSyncJob)();
        }
        catch (err) {
            console.error("[Cron] Scheduled sync failed:", err);
        }
    });
    // Run one immediate sync on startup so the database isn't empty
    setTimeout(async () => {
        console.log("[Cron] Running initial startup synchronization...");
        try {
            await (0, exports.runSyncJob)();
        }
        catch (err) {
            console.error("[Sync] Initial sync failed:", err);
        }
    }, 1000);
};
exports.startCron = startCron;
