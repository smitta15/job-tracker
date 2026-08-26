"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.jobFetcherService = exports.JobFetcherService = void 0;
const Job_1 = __importDefault(require("../models/Job"));
const Settings_1 = __importDefault(require("../models/Settings"));
const linkedin_provider_1 = require("./linkedin.provider");
const mock_provider_1 = require("./mock.provider");
const matching_service_1 = require("./matching.service");
const defaults_1 = require("../constants/defaults");
class JobFetcherService {
    constructor() {
        const providerName = (process.env.JOB_PROVIDER || "linkedin").toLowerCase();
        if (providerName === "mock") {
            this.provider = new mock_provider_1.MockJobProvider();
        }
        else {
            this.provider = new linkedin_provider_1.LinkedInJobProvider();
        }
        console.log(`[JobFetcher] Active provider: ${this.provider.name}`);
    }
    getProviderName() {
        return this.provider.name;
    }
    async searchJobs(params) {
        return this.provider.searchJobs(params);
    }
    async enrichAllJobs(jobs) {
        const enrichedList = [];
        for (const job of jobs) {
            try {
                const enriched = await this.provider.enrichJob(job);
                enrichedList.push(enriched);
            }
            catch (err) {
                console.warn(`[JobFetcher] Failed to enrich job ${job.id}: ${err.message}. Using basic data.`);
                enrichedList.push(job);
            }
        }
        return enrichedList;
    }
    async processJob(jobData, settings) {
        const { roleScore, skillScore, matchScore, matchedSkills, missingSkills } = (0, matching_service_1.scoreJob)(jobData, settings);
        jobData.matchScore = matchScore;
        await Job_1.default.findOneAndUpdate({ linkedinJobId: jobData.id }, {
            $set: {
                title: jobData.title,
                company: jobData.company,
                companyLogo: jobData.companyLogo,
                location: jobData.location,
                description: jobData.description,
                jobUrl: jobData.jobUrl,
                externalApplicationUrl: jobData.externalApplicationUrl,
                searchedRole: settings.role || defaults_1.DEFAULT_ROLE,
                postedAt: jobData.postedAt,
                roleScore,
                skillScore,
                matchScore,
                matchedSkills,
                missingSkills,
            },
            $setOnInsert: { status: "NEW", statusHistory: [], appliedAt: null },
        }, { upsert: true, new: true, setDefaultsOnInsert: true });
    }
    async syncJobs(options) {
        const startTime = Date.now();
        let settings = await Settings_1.default.findOne();
        if (!settings) {
            settings = await Settings_1.default.create({
                role: defaults_1.DEFAULT_ROLE,
                location: defaults_1.DEFAULT_LOCATION,
                skills: [...defaults_1.DEFAULT_SKILLS],
            });
        }
        const activeRole = options?.role?.trim() || settings.role || defaults_1.DEFAULT_ROLE;
        const activeLocation = options?.location?.trim() || settings.location || defaults_1.DEFAULT_LOCATION;
        const queries = [{ role: activeRole, location: activeLocation }];
        let totalFound = 0;
        let totalNew = 0;
        let totalSkipped = 0;
        let totalErrors = 0;
        let totalScoreSum = 0;
        let processedCount = 0;
        for (const query of queries) {
            try {
                console.log(`\n Fetching: "${query.role}" in ${query.location}`);
                const jobs = [];
                const seenIds = new Set();
                // Pagination loop to fetch 50 jobs (step size 10, as each guest page returns 10 records)
                for (let startOffset = 0; startOffset < 50; startOffset += 10) {
                    const batch = await this.searchJobs({
                        role: query.role,
                        location: query.location,
                        start: startOffset,
                    });
                    console.log(`  Fetched ${batch.length} jobs at offset ${startOffset}`);
                    if (batch.length === 0)
                        break;
                    for (const job of batch) {
                        if (job.id && !seenIds.has(job.id)) {
                            seenIds.add(job.id);
                            jobs.push(job);
                        }
                    }
                }
                console.log(` Found ${jobs.length} unique jobs in search for "${query.role}".`);
                totalFound += jobs.length;
                if (jobs.length === 0)
                    continue;
                // Pre-filter duplicates from DB to prevent redundant scraping overhead
                const newJobs = [];
                for (const job of jobs) {
                    if (job.jobUrl) {
                        const existingJob = await Job_1.default.findOne({
                            $or: [
                                { linkedinJobId: job.id },
                                { externalApplicationUrl: job.jobUrl },
                            ],
                        });
                        if (existingJob) {
                            console.log(`   - Skipping duplicate (already in DB): ${job.title}`);
                            totalSkipped++;
                            continue;
                        }
                    }
                    newJobs.push(job);
                }
                if (newJobs.length === 0) {
                    console.log(` No new unique jobs to process for "${query.role}".`);
                    continue;
                }
                // Limit to 50 jobs per role search as requested
                const toEnrich = newJobs.slice(0, 50);
                console.log(` Enriching ${toEnrich.length} new unique jobs...`);
                const enriched = await this.enrichAllJobs(toEnrich);
                console.log(` Enriched ${enriched.length} jobs. Inserting into DB...`);
                totalNew += enriched.length;
                for (const jobData of enriched) {
                    try {
                        await this.processJob(jobData, settings);
                        processedCount++;
                        totalScoreSum += jobData.matchScore || 0;
                        console.log(` ✓ Processed: ${jobData.title} (match ${jobData.matchScore ?? "-"}%)`);
                    }
                    catch (err) {
                        totalErrors++;
                        console.error(` ✗ Error processing job ${jobData.title}: ${err.message}`);
                    }
                }
            }
            catch (err) {
                totalErrors++;
                console.error(` !! Error in sync for role ${query.role}: ${err.message}`);
            }
        }
        const elapsedSeconds = ((Date.now() - startTime) / 1000).toFixed(1);
        const avgScore = processedCount > 0 ? Math.round(totalScoreSum / processedCount) : 0;
        console.log(`\n========================================`);
        console.log(`[JobFetcher] Sync Summary`);
        console.log(`Role Searched: "${activeRole}"`);
        console.log(`Skills Used: [${(settings.skills || []).join(", ")}]`);
        console.log(`Jobs Found: ${totalFound}`);
        console.log(`New Jobs Enriched & Saved: ${totalNew}`);
        console.log(`Duplicates Skipped: ${totalSkipped}`);
        console.log(`Errors: ${totalErrors}`);
        console.log(`Average Match Score: ${avgScore}%`);
        console.log(`Elapsed Time: ${elapsedSeconds}s`);
        console.log(`========================================\n`);
    }
}
exports.JobFetcherService = JobFetcherService;
exports.jobFetcherService = new JobFetcherService();
