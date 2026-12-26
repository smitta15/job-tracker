import axios from "axios";
import { JobProvider, RawJob } from "../types";
import { sleep } from "../utils/sleep";

interface AdzunaListing {
  id: string | number;
  title?: string;
  description?: string;
  redirect_url?: string;
  created?: string;
  contract_type?: string;
  contract_time?: string;
  salary_min?: number;
  salary_max?: number;
  salary_currency?: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
}

export class AdzunaJobProvider implements JobProvider {
  public readonly name = "adzuna";
  private readonly appId = process.env.ADZUNA_APP_ID || "";
  private readonly appKey = process.env.ADZUNA_APP_KEY || "";
  private readonly country = (process.env.ADZUNA_COUNTRY || "in").toLowerCase();

  public isConfigured(): boolean {
    return Boolean(this.appId && this.appKey);
  }

  public async searchJobs(params: { role: string; location: string }): Promise<RawJob[]> {
    if (!this.isConfigured()) return [];

    const jobs: RawJob[] = [];
    for (let page = 1; page <= 2; page += 1) {
      let data: { results?: AdzunaListing[] } | null = null;
      for (let attempt = 1; attempt <= 5 && !data; attempt += 1) {
        try {
          const response = await axios.get<{ results?: AdzunaListing[] }>(
            `https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(this.country)}/search/${page}`,
            {
          params: {
            app_id: this.appId,
            app_key: this.appKey,
            results_per_page: 20,
            ...(params.role.trim() ? { what: params.role.trim() } : {}),
            where: params.location,
            "content-type": "application/json",
          },
          timeout: 15000,
            }
          );
          data = response.data;
        } catch (error: any) {
          if (attempt === 5) throw error;
          await sleep(1000 * 2 ** (attempt - 1));
        }
      }
      if (!data) continue;

      for (const item of data.results || []) {
        const postingUrl = validHttpsUrl(item.redirect_url);
        if (!item.id || !item.title?.trim() || !postingUrl) continue;
        jobs.push({
          id: String(item.id),
          provider: this.name,
          title: item.title.trim(),
          company: item.company?.display_name?.trim() || "Company not specified",
          companyLogo: "",
          location: item.location?.display_name?.trim() || "Location not specified",
          description: item.description?.trim() || "",
          jobUrl: postingUrl,
          externalApplicationUrl: "",
          employmentType: normalizeEmploymentType(item.contract_time || item.contract_type || ""),
          salaryMin: item.salary_min ?? null,
          salaryMax: item.salary_max ?? null,
          salaryCurrency: item.salary_currency || "",
          seniority: inferSeniority(item.title || ""),
          remote: /\bremote|work from home\b/i.test(`${item.title} ${item.description}`),
          postedAt: item.created || "",
        });
      }
    }

    return jobs;
  }
}

const validHttpsUrl = (value?: string): string => {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
};

const normalizeEmploymentType = (value: string): string => {
  const type = value.toLowerCase();
  if (type.includes("full")) return "full_time";
  if (type.includes("part")) return "part_time";
  if (type.includes("intern")) return "internship";
  if (type.includes("contract")) return "contract";
  if (type.includes("permanent")) return "full_time";
  return value;
};

const inferSeniority = (title: string): string => {
  const value = title.toLowerCase();
  if (/(principal|staff|lead|head|director)/.test(value)) return "lead";
  if (/(senior|sr\.)/.test(value)) return "senior";
  if (/(junior|jr\.|graduate|entry)/.test(value)) return "entry";
  return "mid";
};
