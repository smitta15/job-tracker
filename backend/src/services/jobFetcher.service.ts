import Job from "../models/Job";
import Settings from "../models/Settings";
import SyncRun from "../models/SyncRun";
import { JobProvider, RawJob } from "../types";
import { AdzunaJobProvider } from "./adzuna.provider";
import { RemotiveJobProvider } from "./remotive.provider";
import { scoreJob } from "./matching.service";
import { DEFAULT_ROLE, DEFAULT_LOCATION, DEFAULT_SKILLS } from "../constants/defaults";

export interface SyncSummary {
  processed: number;
  providersUpdated: string[];
  providersSkipped: string[];
}

export class JobFetcherService {
  private readonly providers: JobProvider[];
  private readonly adzunaConfigured: boolean;
  private readonly adzunaRequested: boolean;

  constructor() {
    const adzuna = new AdzunaJobProvider();
    const remotive = new RemotiveJobProvider();
    const requestedProviders = (process.env.JOB_PROVIDERS || "adzuna,remotive")
      .split(",")
      .map((provider) => provider.trim().toLowerCase())
      .filter((provider, index, providers) => provider && providers.indexOf(provider) === index);

    this.adzunaConfigured = adzuna.isConfigured();
    this.adzunaRequested = requestedProviders.includes("adzuna");
    const configuredProviders: JobProvider[] = [];
    for (const name of requestedProviders) {
      if (name === "adzuna" && adzuna.isConfigured()) configuredProviders.push(adzuna);
      else if (name === "remotive") configuredProviders.push(remotive);
      else if (name === "adzuna") continue;
      else {
        throw new Error(`Unknown job provider "${name}". Use adzuna and/or remotive.`);
      }
    }
    this.providers = configuredProviders;

    console.log(`[JobFetcher] Active providers: ${this.getProviderName()}`);
  }

  public getProviderName(): string {
    const names = this.providers.map((provider) => provider.name);
    if (this.adzunaRequested && !this.adzunaConfigured) names.push("adzuna (credentials not configured)");
    return names.join(", ") || "none";
  }

  private async processJob(
    jobData: RawJob,
    userId: string,
    settings: {
      role: string;
      skills: string[];
      experienceYears?: number | null;
      education?: string;
      employmentType?: string;
      searchedRole?: string;
    }
  ): Promise<void> {
    const {
      roleScore,
      skillScore,
      experienceScore,
      educationScore,
      employmentScore,
      matchScore,
      matchedSkills,
      missingSkills,
    } = scoreJob(jobData, settings);
    const jobUrl = validHttpUrl(jobData.jobUrl);
    const canonicalUrl = canonicalizeUrl(jobUrl);
    if (!jobData.id || !jobData.provider || !jobData.title?.trim() || !jobUrl) {
      throw new Error(`Provider returned an incomplete or invalid posting (${jobData.provider || "unknown"})`);
    }

    await Job.findOneAndUpdate(
      {
        $or: [
          { userId, provider: jobData.provider, providerJobId: jobData.id },
          { userId, canonicalUrl },
          { userId, jobUrl },
        ],
      },
      {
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
          searchedRole: settings.searchedRole || settings.role || DEFAULT_ROLE,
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
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
  }

  public async syncJobs(options?: { role?: string; location?: string; userId?: string }): Promise<SyncSummary> {
    if (this.providers.length === 0) {
      throw new Error("No job providers are ready. Configure ADZUNA_APP_ID and ADZUNA_APP_KEY, or enable remotive in JOB_PROVIDERS.");
    }

    if (!options?.userId) throw new Error("Authentication is required to synchronize jobs");
    let settings = await Settings.findOne({ userId: options.userId });
    if (!settings) {
      settings = await Settings.create({
        userId: options.userId,
        role: DEFAULT_ROLE,
        location: DEFAULT_LOCATION,
        skills: [...DEFAULT_SKILLS],
      });
    }

    const role = options?.role !== undefined
      ? options.role.trim()
      : settings.role || DEFAULT_ROLE;
    const location = options?.location?.trim() || settings.location || DEFAULT_LOCATION;
    if (!settings.providerSyncAt) settings.providerSyncAt = new Map();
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

    const results = await Promise.allSettled(
      readyProviders.map((provider) => provider.searchJobs({ role, location }))
    );
    for (const [index, result] of results.entries()) {
      if (result.status === "fulfilled") {
        settings.providerSyncAt.set(readyProviders[index].name, new Date());
      }
    }
    await settings.save();
    const providersUpdated = results.flatMap((result, index) =>
      result.status === "fulfilled" ? [readyProviders[index].name] : []
    );
    const providerErrors = results.flatMap((result, index) =>
      result.status === "rejected"
        ? [`${readyProviders[index].name}: ${getErrorMessage(result.reason)}`]
        : []
    );
    const syncRunIds = await Promise.all(
      results.map(async (result, index) => {
        const syncRun = await SyncRun.create({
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
      })
    );
    const successfulResults = results.flatMap((result) =>
      result.status === "fulfilled" ? result.value : []
    );

    if (successfulResults.length === 0 && providerErrors.length === readyProviders.length) {
      throw new Error(`All job providers failed: ${providerErrors.join("; ")}`);
    }

    const uniqueJobs = new Map<string, RawJob>();
    for (const job of successfulResults) {
      const dedupeKey =
        canonicalizeUrl(validHttpUrl(job.jobUrl)) || `${job.provider}:${job.id}`;
      if (!uniqueJobs.has(dedupeKey)) uniqueJobs.set(dedupeKey, job);
    }

    let processed = 0;
    const jobErrors: string[] = [];
    const jobErrorsByProvider = new Map<number, string[]>();
    for (const job of uniqueJobs.values()) {
      try {
        await this.processJob(job, options.userId!, {
          role: settings.role || DEFAULT_ROLE,
          skills: settings.skills,
          experienceYears: settings.experienceYears,
          education: settings.education,
          employmentType: settings.employmentType,
          searchedRole: role || "All roles",
        });
        processed += 1;
        const providerIndex = readyProviders.findIndex((provider) => provider.name === job.provider);
        if (providerIndex >= 0 && syncRunIds[providerIndex]) {
          await SyncRun.updateOne(
            { _id: syncRunIds[providerIndex] },
            { $inc: { listingsProcessed: 1 } }
          );
        }
      } catch (error) {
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
    await Promise.all(
      [...jobErrorsByProvider.entries()].map(([index, errors]) =>
        SyncRun.updateOne(
          { _id: syncRunIds[index] },
          { $set: { success: false, error: errors.join("; ") } }
        )
      )
    );

    await Job.updateMany(
      {
        userId: options.userId,
        isActive: true,
        status: "NEW",
        lastSeenAt: { $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      { $set: { isActive: false } }
    );

    if (providerErrors.length || jobErrors.length) {
      console.warn("[JobFetcher] Partial sync:", [...providerErrors, ...jobErrors].join("; "));
    }
    if (skippedProviders.length) {
      console.info(`[JobFetcher] Providers skipped due to refresh limits: ${skippedProviders.join(", ")}`);
    }
    console.log(
      `[JobFetcher] Sync completed: ${processed} real listings processed for "${role}" in "${location}".`
    );
    return { processed, providersUpdated, providersSkipped: skippedProviders };
  }
}

const validHttpsUrl = (value?: string): string => {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
};

const validHttpUrl = (value?: string): string => {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
};

const canonicalizeUrl = (value: string): string => {
  if (!value) return "";
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    return `${hostname}${pathname}`;
  } catch {
    return "";
  }
};

const getErrorMessage = (error: unknown): string => {
  const err = error as { message?: string; code?: string };
  const message = error instanceof Error ? error.message : String(error);
  if (err?.code === "EAI_AGAIN" || err?.code === "ENOTFOUND") {
    return `DNS lookup failed for the provider (${err.code}). Check the server's DNS/network connection and retry.`;
  }
  return message;
};

export const jobFetcherService = new JobFetcherService();
