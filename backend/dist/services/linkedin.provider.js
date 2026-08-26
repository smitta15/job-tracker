"use strict";
/**
 * LinkedIn Guest API Scraper Provider.
 *
 * NOTE: These endpoints are undocumented LinkedIn guest APIs.
 * Scraping may be against LinkedIn's Terms of Service and markup/endpoints
 * may change without notice. The JobProvider interface is designed so that
 * an official job board API can be seamlessly swapped in without modifying
 * core business logic.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LinkedInJobProvider = void 0;
const axios_1 = __importDefault(require("axios"));
const cheerio = __importStar(require("cheerio"));
const sleep_1 = require("../utils/sleep");
const text_1 = require("../utils/text");
const mock_provider_1 = require("./mock.provider");
class LinkedInJobProvider {
    constructor() {
        this.name = "linkedin";
        this.consecutiveFailures = 0;
        this.fallbackProvider = null;
        this.scrapeDelayMs = Number(process.env.SCRAPE_DELAY_MS) || 2500;
        this.client = axios_1.default.create({
            timeout: 15000,
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9",
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
            },
        });
    }
    getFallback() {
        return this.fallbackProvider;
    }
    handleRateLimitOrError(err) {
        const status = err?.response?.status;
        if (status === 429 || status === 403) {
            console.warn(`[LinkedIn Scraper] Received HTTP ${status} (Rate limited/Forbidden). Falling back to mock provider for remainder of session.`);
            this.fallbackProvider = new mock_provider_1.MockJobProvider();
        }
        else {
            this.consecutiveFailures++;
            if (this.consecutiveFailures >= 3) {
                console.warn(`[LinkedIn Scraper] Encountered ${this.consecutiveFailures} consecutive failures. Switching to fallback mock provider.`);
                this.fallbackProvider = new mock_provider_1.MockJobProvider();
            }
        }
    }
    async searchJobs(params) {
        const initialFallback = this.getFallback();
        if (initialFallback) {
            return initialFallback.searchJobs(params);
        }
        const { role, location, start } = params;
        const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodeURIComponent(role)}&location=${encodeURIComponent(location)}&start=${start}`;
        let responseData = "";
        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
            try {
                await (0, sleep_1.sleep)(this.scrapeDelayMs);
                const res = await this.client.get(url);
                responseData = res.data;
                this.consecutiveFailures = 0;
                break;
            }
            catch (err) {
                attempts++;
                console.warn(`[LinkedIn Scraper] Search request attempt ${attempts} failed: ${err.message}`);
                this.handleRateLimitOrError(err);
                const dynamicFallback = this.getFallback();
                if (dynamicFallback) {
                    return dynamicFallback.searchJobs(params);
                }
                if (attempts < maxAttempts) {
                    await (0, sleep_1.sleep)(attempts * 2000);
                }
            }
        }
        if (!responseData || typeof responseData !== "string") {
            return [];
        }
        const $ = cheerio.load(responseData);
        const jobs = [];
        $("li").each((_, el) => {
            const card = $(el);
            // Title
            const titleEl = card.find(".base-search-card__title");
            const title = titleEl.text().trim();
            // Company
            const companyEl = card.find(".base-search-card__subtitle");
            const company = companyEl.text().trim();
            // Location
            const locationEl = card.find(".job-search-card__location");
            const jobLocation = locationEl.text().trim();
            // Posted At
            const timeEl = card.find("time");
            const postedAt = timeEl.attr("datetime") || timeEl.text().trim() || new Date().toISOString();
            // URL
            const linkEl = card.find("a.base-card__full-link");
            const jobUrl = linkEl.attr("href") || "";
            // Logo
            const imgEl = card.find("img.artdeco-entity-image");
            const companyLogo = imgEl.attr("data-delayed-url") || imgEl.attr("src") || "";
            // Job ID
            let id = "";
            const entityUrn = card.find("[data-entity-urn]").attr("data-entity-urn") || card.attr("data-entity-urn");
            if (entityUrn) {
                const urnMatch = entityUrn.match(/jobPosting:(\d+)/);
                if (urnMatch && urnMatch[1]) {
                    id = urnMatch[1];
                }
            }
            if (!id && jobUrl) {
                const urlMatch = jobUrl.match(/view\/(?:[^\/]+-)?(\d+)/) || jobUrl.match(/-(\d+)\/?(?:\?|$)/);
                if (urlMatch && urlMatch[1]) {
                    id = urlMatch[1];
                }
            }
            // Discard any card without a resolvable job id or title
            if (!id || !title) {
                return;
            }
            jobs.push({
                id,
                title,
                company: company || "Unknown Company",
                companyLogo,
                location: jobLocation || location,
                description: "",
                jobUrl,
                externalApplicationUrl: jobUrl,
                postedAt,
            });
        });
        return jobs;
    }
    async enrichJob(job) {
        const initialFallback = this.getFallback();
        if (initialFallback) {
            return initialFallback.enrichJob(job);
        }
        if (!job.id) {
            return job;
        }
        const detailUrl = `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${encodeURIComponent(job.id)}`;
        let responseData = "";
        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
            try {
                await (0, sleep_1.sleep)(this.scrapeDelayMs);
                const res = await this.client.get(detailUrl);
                responseData = res.data;
                this.consecutiveFailures = 0;
                break;
            }
            catch (err) {
                attempts++;
                console.warn(`[LinkedIn Scraper] Enrich request attempt ${attempts} for job ${job.id} failed: ${err.message}`);
                this.handleRateLimitOrError(err);
                const dynamicFallback = this.getFallback();
                if (dynamicFallback) {
                    return dynamicFallback.enrichJob(job);
                }
                if (attempts < maxAttempts) {
                    await (0, sleep_1.sleep)(attempts * 2000);
                }
            }
        }
        if (!responseData || typeof responseData !== "string") {
            return job;
        }
        const $ = cheerio.load(responseData);
        const descEl = $(".description__text").length ? $(".description__text") : $(".show-more-less-html__markup");
        const rawHtml = descEl.html() || "";
        const plainText = (0, text_1.stripHtml)(rawHtml);
        const description = (0, text_1.truncateText)(plainText, 5000);
        return {
            ...job,
            description: description || job.description || "",
        };
    }
}
exports.LinkedInJobProvider = LinkedInJobProvider;
