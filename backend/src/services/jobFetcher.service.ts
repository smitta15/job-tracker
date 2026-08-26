import Job from "../models/Job";
import Settings from "../models/Settings";
import { JobProvider, RawJob } from "../types";
import { LinkedInJobProvider } from "./linkedin.provider";
import { MockJobProvider } from "./mock.provider";
import { scoreJob } from "./matching.service";
import { DEFAULT_ROLE, DEFAULT_LOCATION, DEFAULT_SKILLS } from "../constants/defaults";

export class JobFetcherService {
  private provider: JobProvider;

  constructor() {
    const providerName = (process.env.JOB_PROVIDER || "linkedin").toLowerCase();
    if (providerName === "mock") {
      this.provider = new MockJobProvider();
    } else {
      this.provider = new LinkedInJobProvider();
    }
    console.log(`[JobFetcher] Active provider: ${this.provider.name}`);
  }

  public getProviderName(): string {
    return this.provider.name;
  }

  public async searchJobs(params: { role: string; location: string; start: number }): Promise<RawJob[]> {
    return this.provider.searchJobs(params);
  }

  public async enrichAllJobs(jobs: RawJob[]): Promise<RawJob[]> {
    const enrichedList: RawJob[] = [];
    for (const job of jobs) {
      try {
        const enriched = await this.provider.enrichJob(job);
        enrichedList.push(enriched);
      } catch (err: any) {
        console.warn(`[JobFetcher] Failed to enrich job ${job.id}: ${err.message}. Using basic data.`);
        enrichedList.push(job);
      }
    }
    return enrichedList;
  }

  public async processJob(jobData: RawJob, settings: any): Promise<void> {
    const { roleScore, skillScore, matchScore, matchedSkills, missingSkills } = scoreJob(
      jobData,
      settings
    );
    jobData.matchScore = matchScore;

    await Job.findOneAndUpdate(
      { linkedinJobId: jobData.id },
      {
        $set: {
          title: jobData.title,
          company: jobData.company,
          companyLogo: jobData.companyLogo,
          location: jobData.location,
          description: jobData.description,
          jobUrl: jobData.jobUrl,
          externalApplicationUrl: jobData.externalApplicationUrl,
          searchedRole: settings.role || DEFAULT_ROLE,
          postedAt: jobData.postedAt,
          roleScore,
          skillScore,
          matchScore,
          matchedSkills,
          missingSkills,
        },
        $setOnInsert: { status: "NEW", statusHistory: [], appliedAt: null },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  public async syncJobs(options?: { role?: string; location?: string }): Promise<void> {
    const startTime = Date.now();
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({
        role: DEFAULT_ROLE,
        location: DEFAULT_LOCATION,
        skills: [...DEFAULT_SKILLS],
      });
    }

    const activeRole = options?.role?.trim() || settings.role || DEFAULT_ROLE;
    const activeLocation = options?.location?.trim() || settings.location || DEFAULT_LOCATION;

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
        const jobs: any[] = [];
        const seenIds = new Set<string>();

        // Pagination loop to fetch 50 jobs (step size 10, as each guest page returns 10 records)
        for (let startOffset = 0; startOffset < 50; startOffset += 10) {
          const batch = await this.searchJobs({
            role: query.role,
            location: query.location,
            start: startOffset,
          });
          console.log(`  Fetched ${batch.length} jobs at offset ${startOffset}`);
          if (batch.length === 0) break;
          for (const job of batch) {
            if (job.id && !seenIds.has(job.id)) {
              seenIds.add(job.id);
              jobs.push(job);
            }
          }
        }

        console.log(` Found ${jobs.length} unique jobs in search for "${query.role}".`);
        totalFound += jobs.length;
        if (jobs.length === 0) continue;

        // Pre-filter duplicates from DB to prevent redundant scraping overhead
        const newJobs: any[] = [];
        for (const job of jobs) {
          if (job.jobUrl) {
            const existingJob = await Job.findOne({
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
          } catch (err: any) {
            totalErrors++;
            console.error(` ✗ Error processing job ${jobData.title}: ${err.message}`);
          }
        }
      } catch (err: any) {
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

export const jobFetcherService = new JobFetcherService();
