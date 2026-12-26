"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.jobFetcherService = exports.JobFetcherService = void 0;
const Job_1 = __importDefault(require("../models/Job"));
const Settings_1 = __importDefault(require("../models/Settings"));
const SyncRun_1 = __importDefault(require("../models/SyncRun"));
const adzuna_provider_1 = require("./adzuna.provider");
const remotive_provider_1 = require("./remotive.provider");
const matching_service_1 = require("./matching.service");
const defaults_1 = require("../constants/defaults");
class JobFetcherService {
    constructor() {
        const adzuna = new adzuna_provider_1.AdzunaJobProvider();
        const remotive = new remotive_provider_1.RemotiveJobProvider();
        const requestedProviders = (process.env.JOB_PROVIDERS || "adzuna,remotive")
            .split(",")
            .map((provider) => provider.trim().toLowerCase())
            .filter((provider, index, providers) => provider && providers.indexOf(provider) === index);
        this.adzunaConfigured = adzuna.isConfigured();
        this.adzunaRequested = requestedProviders.includes("adzuna");
        const configuredProviders = [];
        for (const name of requestedProviders) {
            if (name === "adzuna" && adzuna.isConfigured())
                configuredProviders.push(adzuna);
            else if (name === "remotive")
                configuredProviders.push(remotive);
            else if (name === "adzuna")
                continue;
            else {
                throw new Error(`Unknown job provider "${name}". Use adzuna and/or remotive.`);
            }
        }
        this.providers = configuredProviders;
        console.log(`[JobFetcher] Active providers: ${this.getProviderName()}`);
    }
    getProviderName() {
        const names = this.providers.map((provider) => provider.name);
        if (this.adzunaRequested && !this.adzunaConfigured)
            names.push("adzuna (credentials not configured)");
        return names.join(", ") || "none";
    }
    async processJob(jobData, userId, settings) {
        const { roleScore, skillScore, experienceScore, educationScore, employmentScore, matchScore, matchedSkills, missingSkills, } = (0, matching_service_1.scoreJob)(jobData, settings);
        const jobUrl = validHttpUrl(jobData.jobUrl);
        const canonicalUrl = canonicalizeUrl(jobUrl);
        if (!jobData.id || !jobData.provider || !jobData.title?.trim() || !jobUrl) {
            throw new Error(`Provider returned an incomplete or invalid posting (${jobData.provider || "unknown"})`);
        }
        await Job_1.default.findOneAndUpdate({
            $or: [
                { userId, provider: jobData.provider, providerJobId: jobData.id },
                { userId, canonicalUrl },
                { userId, jobUrl },
            ],
        }, {
            $set: {
                userId,
                provider: jobData.provider,
                providerJobId: jobData.id,
                title: jobData.title.trim(),
                company: jobData.company?.trim() || "Company not specified",
                companyLogo: validHttpsUrl(jobData.companyLogo),
                location: jobData.location?.trim() || "Location not specified",
                description: jobData.description || "",
                jobUrl,
                canonicalUrl,
                externalApplicationUrl: validHttpUrl(jobData.externalApplicationUrl),
                employmentType: jobData.employmentType || "",
                salaryMin: jobData.salaryMin ?? null,
                salaryMax: jobData.salaryMax ?? null,
                salaryCurrency: jobData.salaryCurrency || "",
                seniority: jobData.seniority || "",
                remote: Boolean(jobData.remote),
                searchedRole: settings.searchedRole || settings.role || defaults_1.DEFAULT_ROLE,
                postedAt: jobData.postedAt || "",
                roleScore,
                skillScore,
                experienceScore,
                educationScore,
                employmentScore,
                matchScore,
                matchedSkills,
                missingSkills,
                isActive: true,
                lastSeenAt: new Date(),
            },
            $setOnInsert: { status: "NEW", statusHistory: [], notes: "", appliedAt: null },
        }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
    }
    async syncJobs(options) {
        if (this.providers.length === 0) {
            throw new Error("No job providers are ready. Configure ADZUNA_APP_ID and ADZUNA_APP_KEY, or enable remotive in JOB_PROVIDERS.");
        }
        if (!options?.userId)
            throw new Error("Authentication is required to synchronize jobs");
        let settings = await Settings_1.default.findOne({ userId: options.userId });
        if (!settings) {
            settings = await Settings_1.default.create({
                userId: options.userId,
                role: defaults_1.DEFAULT_ROLE,
                location: defaults_1.DEFAULT_LOCATION,
                skills: [...defaults_1.DEFAULT_SKILLS],
            });
        }
        const role = options?.role !== undefined
            ? options.role.trim()
            : settings.role || defaults_1.DEFAULT_ROLE;
        const location = options?.location?.trim() || settings.location || defaults_1.DEFAULT_LOCATION;
        if (!settings.providerSyncAt)
            settings.providerSyncAt = new Map();
        const now = Date.now();
        const readyProviders = this.providers.filter((provider) => {
            const lastSync = settings.providerSyncAt.get(provider.name)?.getTime() || 0;
            return now - lastSync >= (provider.minimumSyncIntervalMs || 0);
        });
        const skippedProviders = this.providers
            .filter((provider) => !readyProviders.includes(provider))
            .map((provider) => provider.name);
        if (readyProviders.length === 0) {
            return { processed: 0, providersUpdated: [], providersSkipped: skippedProviders };
        }
        const results = await Promise.allSettled(readyProviders.map((provider) => provider.searchJobs({ role, location })));
        for (const [index, result] of results.entries()) {
            if (result.status === "fulfilled") {
                settings.providerSyncAt.set(readyProviders[index].name, new Date());
            }
        }
        await settings.save();
        const providersUpdated = results.flatMap((result, index) => result.status === "fulfilled" ? [readyProviders[index].name] : []);
        const providerErrors = results.flatMap((result, index) => result.status === "rejected"
            ? [`${readyProviders[index].name}: ${getErrorMessage(result.reason)}`]
            : []);
        const syncRunIds = await Promise.all(results.map(async (result, index) => {
            const syncRun = await SyncRun_1.default.create({
                userId: options.userId,
                startedAt: new Date(now),
                completedAt: new Date(),
                provider: readyProviders[index].name,
                success: result.status === "fulfilled",
                listingsFound: result.status === "fulfilled" ? result.value.length : 0,
                listingsProcessed: 0,
                error: result.status === "rejected" ? getErrorMessage(result.reason) : "",
            });
            return syncRun._id;
        }));
        const successfulResults = results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
        if (successfulResults.length === 0 && providerErrors.length === readyProviders.length) {
            throw new Error(`All job providers failed: ${providerErrors.join("; ")}`);
        }
        const uniqueJobs = new Map();
        for (const job of successfulResults) {
            const dedupeKey = canonicalizeUrl(validHttpUrl(job.jobUrl)) || `${job.provider}:${job.id}`;
            if (!uniqueJobs.has(dedupeKey))
                uniqueJobs.set(dedupeKey, job);
        }
        let processed = 0;
        const jobErrors = [];
        const jobErrorsByProvider = new Map();
        for (const job of uniqueJobs.values()) {
            try {
                await this.processJob(job, options.userId, {
                    role: settings.role || defaults_1.DEFAULT_ROLE,
                    skills: settings.skills,
                    experienceYears: settings.experienceYears,
                    education: settings.education,
                    employmentType: settings.employmentType,
                    searchedRole: role || "All roles",
                });
                processed += 1;
                const providerIndex = readyProviders.findIndex((provider) => provider.name === job.provider);
                if (providerIndex >= 0 && syncRunIds[providerIndex]) {
                    await SyncRun_1.default.updateOne({ _id: syncRunIds[providerIndex] }, { $inc: { listingsProcessed: 1 } });
                }
            }
            catch (error) {
                const message = `${job.provider}/${job.id}: ${getErrorMessage(error)}`;
                jobErrors.push(message);
                const providerIndex = readyProviders.findIndex((provider) => provider.name === job.provider);
                if (providerIndex >= 0) {
                    jobErrorsByProvider.set(providerIndex, [
                        ...(jobErrorsByProvider.get(providerIndex) || []),
                        message,
                    ]);
                }
            }
        }
        await Promise.all([...jobErrorsByProvider.entries()].map(([index, errors]) => SyncRun_1.default.updateOne({ _id: syncRunIds[index] }, { $set: { success: false, error: errors.join("; ") } })));
        await Job_1.default.updateMany({
            userId: options.userId,
            isActive: true,
            status: "NEW",
            lastSeenAt: { $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        }, { $set: { isActive: false } });
        if (providerErrors.length || jobErrors.length) {
            console.warn("[JobFetcher] Partial sync:", [...providerErrors, ...jobErrors].join("; "));
        }
        if (skippedProviders.length) {
            console.info(`[JobFetcher] Providers skipped due to refresh limits: ${skippedProviders.join(", ")}`);
        }
        console.log(`[JobFetcher] Sync completed: ${processed} real listings processed for "${role}" in "${location}".`);
        return { processed, providersUpdated, providersSkipped: skippedProviders };
    }
}
exports.JobFetcherService = JobFetcherService;
const validHttpsUrl = (value) => {
    if (!value)
        return "";
    try {
        const url = new URL(value);
        return url.protocol === "https:" ? url.toString() : "";
    }
    catch {
        return "";
    }
};
const validHttpUrl = (value) => {
    if (!value)
        return "";
    try {
        const url = new URL(value);
        return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
    }
    catch {
        return "";
    }
};
const canonicalizeUrl = (value) => {
    if (!value)
        return "";
    try {
        const url = new URL(value);
        const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
        const pathname = url.pathname.replace(/\/+$/, "") || "/";
        return `${hostname}${pathname}`;
    }
    catch {
        return "";
    }
};
const getErrorMessage = (error) => {
    const err = error;
    const message = error instanceof Error ? error.message : String(error);
    if (err?.code === "EAI_AGAIN" || err?.code === "ENOTFOUND") {
        return `DNS lookup failed for the provider (${err.code}). Check the server's DNS/network connection and retry.`;
    }
    return message;
};
exports.jobFetcherService = new JobFetcherService();
