import axios from "axios";
import { JobProvider, RawJob } from "../types";
import { computeRoleScore } from "./matching.service";
import { stripHtml } from "../utils/text";
import { sleep } from "../utils/sleep";

interface RemotiveListing {
  id: number;
  title?: string;
  company_name?: string;
  company_logo?: string;
  candidate_required_location?: string;
  description?: string;
  url?: string;
  publication_date?: string;
  job_type?: string;
  salary?: string;
}

export class RemotiveJobProvider implements JobProvider {
  public readonly name = "remotive";
  public readonly minimumSyncIntervalMs = 6 * 60 * 60 * 1000;

  public isConfigured(): boolean {
    return true;
  }

  public async searchJobs(params: { role: string; location: string }): Promise<RawJob[]> {
    let data: { jobs?: RemotiveListing[] } | null = null;
    for (let attempt = 1; attempt <= 5 && !data; attempt += 1) {
      try {
        const response = await axios.get<{ jobs?: RemotiveListing[] }>(
          "https://remotive.com/api/remote-jobs",
          {
            params: { ...(params.role.trim() ? { search: params.role.trim() } : {}), limit: 100 },
            timeout: 15000,
            headers: { Accept: "application/json" },
          }
        );
        data = response.data;
      } catch (error: any) {
        if (attempt === 5) throw error;
        await sleep(1000 * 2 ** (attempt - 1));
      }
    }
    if (!data) return [];

    const location = params.location.toLowerCase();
    return (data.jobs || [])
      .filter((item) => item.id && item.title && validHttpsUrl(item.url))
      .filter(
        (item) =>
          computeRoleScore(item.title || "", stripHtml(item.description || ""), params.role) >= 20
      )
      .filter((item) => {
        const requiredLocation = (item.candidate_required_location || "").toLowerCase();
        return !location || location === "remote" || requiredLocation.includes("worldwide") ||
          requiredLocation.includes(location) || requiredLocation === "anywhere";
      })
      .slice(0, 40)
      .map((item) => {
        const postingUrl = validHttpsUrl(item.url);
        return {
          id: String(item.id),
          provider: this.name,
          title: item.title!.trim(),
          company: item.company_name?.trim() || "Company not specified",
          companyLogo: validHttpsUrl(item.company_logo),
          location: item.candidate_required_location?.trim() || "Remote (eligibility not specified)",
          description: stripHtml(item.description || ""),
          jobUrl: postingUrl,
          externalApplicationUrl: "",
          employmentType: item.job_type || "",
          salaryMin: null,
          salaryMax: null,
          salaryCurrency: "",
          seniority: inferSeniority(item.title || ""),
          remote: true,
          postedAt: item.publication_date || "",
        };
      });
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

const inferSeniority = (title: string): string => {
  const value = title.toLowerCase();
  if (/(principal|staff|lead|head|director)/.test(value)) return "lead";
  if (/(senior|sr\.)/.test(value)) return "senior";
  if (/(junior|jr\.|graduate|entry)/.test(value)) return "entry";
  return "mid";
};
