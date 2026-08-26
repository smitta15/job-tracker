"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startCron = exports.runSyncJob = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const jobFetcher_service_1 = require("./services/jobFetcher.service");
let isRunning = false;
/**
 * Executes a job synchronization run with concurrency protection.
 */
const runSyncJob = async (options) => {
    if (isRunning) {
        console.log("[Sync] Sync already running, skipping this tick");
        return false;
    }
    isRunning = true;
    console.log("[Sync] Starting job synchronization run...");
    try {
        await jobFetcher_service_1.jobFetcherService.syncJobs(options);
        console.log("[Sync] Job synchronization completed successfully.");
    }
    catch (err) {
        console.error(`[Sync] Job synchronization encountered an error: ${err.message}`);
    }
    finally {
        isRunning = false;
    }
    return true;
};
exports.runSyncJob = runSyncJob;
/**
 * Initializes the background cron scheduler.
 */
const startCron = () => {
    const schedule = process.env.CRON_SCHEDULE || "0 * * * *";
    console.log(`[Cron] Initializing cron job with schedule: ${schedule}`);
    node_cron_1.default.schedule(schedule, async () => {
        console.log("[Cron] Cron trigger fired.");
        await (0, exports.runSyncJob)();
    });
    // Run one immediate sync on startup so the database isn't empty
    setTimeout(async () => {
        console.log("[Cron] Running initial startup synchronization...");
        await (0, exports.runSyncJob)();
    }, 1000);
};
exports.startCron = startCron;
