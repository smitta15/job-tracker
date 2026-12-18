import { NextFunction, Request, Response, Router } from "express";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import Job from "../models/Job";
import Resume, { IResumeContent, IResumeEntry, IResumeJobContext } from "../models/Resume";
import Settings from "../models/Settings";
import User from "../models/User";
import {
  buildTailoredResumeFallback,
  CandidateProfile,
  extractJobKeywords,
  hydrateResumeWithProfile,
  mergeAiTailoredResume,
} from "../utils/resumeTailor";

const router = Router();
const AI_MODEL = process.env.AI_MODEL || "gpt-4o-mini";
const entrySections = ["education", "projects", "experience", "certifications", "achievements"] as const;
const allowedSections = [...entrySections, "skills", "summary"];
const allowedTemplates = new Set([
  "classic",
  "modern",
  "ats-classic",
  "ats-modern",
  "ats-executive",
  "ats-minimal",
  "ats-technical",
]);
const aiLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many AI requests. Try again later." },
});
const generateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many resume generation requests. Try again later." },
});

router.get("/ai/status", (_req, res) => {
  res.json({
    success: true,
    data: { configured: Boolean(process.env.AI_API_KEY), model: AI_MODEL },
  });
});

router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resumes = await Resume.find({ userId: req.userId })
      .sort({ updatedAt: -1 })
      .limit(50)
      .select("title content jobContext createdAt updatedAt");
    res.json({ success: true, data: resumes });
  } catch (error) {
    next(error);
  }
});

router.post("/generate", generateLimit, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { content, jobContext, jobId, jobTitle, jobCompany, jobDescription } = req.body || {};
    if (!isResumeContent(content)) {
      return res.status(400).json({ success: false, message: "Resume content is incomplete or invalid" });
    }

    const rawContext = (jobContext && typeof jobContext === "object" ? jobContext : {}) as Record<string, unknown>;
    const resolvedJobId = typeof rawContext.jobId === "string"
      ? rawContext.jobId
      : typeof jobId === "string"
        ? jobId
        : "";
    let resolvedTitle = typeof rawContext.title === "string"
      ? rawContext.title.trim()
      : typeof jobTitle === "string"
        ? jobTitle.trim()
        : "";
    let resolvedCompany = typeof rawContext.company === "string"
      ? rawContext.company.trim()
      : typeof jobCompany === "string"
        ? jobCompany.trim()
        : "";
    let resolvedDescription = typeof rawContext.description === "string"
      ? rawContext.description.trim()
      : typeof jobDescription === "string"
        ? jobDescription.trim()
        : "";

    if (resolvedJobId && mongoose.Types.ObjectId.isValid(resolvedJobId)) {
      const selectedJob = await Job.findOne({ _id: resolvedJobId, userId: req.userId }).select("title company description");
      if (selectedJob) {
        if (!resolvedTitle) resolvedTitle = selectedJob.title || "";
        if (!resolvedCompany) resolvedCompany = selectedJob.company || "";
        if (selectedJob.description && selectedJob.description.trim().length >= resolvedDescription.length) {
          resolvedDescription = selectedJob.description.trim();
        }
      }
    }

    if (!resolvedDescription || resolvedDescription.length > 50000) {
      return res.status(400).json({
        success: false,
        message: "Select a job or provide its complete job description (up to 50,000 characters) to generate a tailored resume.",
      });
    }

    const [user, settings] = await Promise.all([
      User.findById(req.userId).select("name email"),
      Settings.findOne({ userId: req.userId }).select("role location skills experienceYears education"),
    ]);

    const profile: CandidateProfile = {
      name: user?.name || "",
      email: user?.email || "",
      location: settings?.location || "",
      role: settings?.role || "",
      skills: settings?.skills || [],
      experienceYears: settings?.experienceYears ?? null,
      education: settings?.education || "",
    };

    const hydrated = hydrateResumeWithProfile(content, profile);
    const { jobSkills, focusLines } = extractJobKeywords(resolvedTitle, resolvedDescription, hydrated.skills);

    if (process.env.AI_API_KEY) {
      const apiUrl = process.env.AI_API_BASE_URL || "https://api.openai.com/v1/chat/completions";
      try {
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.AI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: AI_MODEL,
            temperature: 0.25,
            response_format: { type: "json_object" },
            messages: [
              {
                role: "system",
                content: [
                  "You are an expert ATS resume writer. Return JSON only with keys: {\"summary\": string, \"skills\": string[], \"experience\": [{\"id\": string, \"description\": string}], \"projects\": [{\"id\": string, \"description\": string}], \"tailoringNotes\": string}.",
                  "Tailor the resume specifically for the target job using the complete job description, title, and company provided.",
                  "Highlight the candidate's most relevant skills, experience, and projects that directly address the job's requirements.",
                  "Order skills so those matching the job description come first. Order experience and projects so the most relevant entries come first.",
                  "Never invent employers, degrees, dates, or fake credentials. Ground every claim in the candidate's provided resume and profile.",
                  "Keep summary concise (2-4 sentences) and specifically aligned to the target role and company.",
                ].join(" "),
              },
              {
                role: "user",
                content: JSON.stringify({
                  targetJob: {
                    title: resolvedTitle,
                    company: resolvedCompany,
                    description: resolvedDescription,
                    extractedSkills: jobSkills,
                    keyRequirements: focusLines,
                  },
                  candidateProfile: profile,
                  currentResume: {
                    summary: hydrated.summary,
                    skills: hydrated.skills,
                    experience: hydrated.experience,
                    projects: hydrated.projects,
                    education: hydrated.education,
                  },
                }),
              },
            ],
          }),
          signal: AbortSignal.timeout(30000),
        });

        if (response.ok) {
          const payload = await response.json() as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const rawContent = payload.choices?.[0]?.message?.content;
          if (typeof rawContent === "string") {
            const parsed = JSON.parse(rawContent.replace(/^```(?:json)?\s*|\s*```$/g, ""));
            const merged = mergeAiTailoredResume(hydrated, parsed, resolvedTitle, resolvedDescription);
            return res.json({
              success: true,
              data: {
                content: merged.content,
                highlightedSkills: merged.highlightedSkills,
                tailoringNotes: merged.tailoringNotes,
                jobTitle: resolvedTitle,
                jobCompany: resolvedCompany,
                jobDescription: resolvedDescription,
                usedAi: true,
                model: AI_MODEL,
              },
            });
          }
        }
      } catch {
        // Fall through to deterministic job-specific tailoring fallback
      }
    }

    const fallback = buildTailoredResumeFallback({
      content: hydrated,
      jobTitle: resolvedTitle,
      jobCompany: resolvedCompany,
      jobDescription: resolvedDescription,
      profile,
    });

    res.json({
      success: true,
      data: {
        content: fallback.content,
        highlightedSkills: fallback.highlightedSkills,
        tailoringNotes: fallback.tailoringNotes,
        jobTitle: resolvedTitle,
        jobCompany: resolvedCompany,
        jobDescription: resolvedDescription,
        usedAi: false,
        model: "job-matcher",
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post("/improve", aiLimit, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!process.env.AI_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "AI suggestions are not configured. Add AI_API_KEY to the backend environment.",
      });
    }

    const { content, jobDescription, jobTitle, jobCompany } = req.body || {};
    if (!isResumeContent(content)) {
      return res.status(400).json({ success: false, message: "Resume content is incomplete or invalid" });
    }
    if (typeof jobDescription !== "string" || !jobDescription.trim() || jobDescription.length > 50000) {
      return res.status(400).json({ success: false, message: "A job description of 50,000 characters or fewer is required" });
    }

    const sources = getEditableSources(content);
    if (sources.length === 0) {
      return res.status(400).json({ success: false, message: "Add resume content before requesting suggestions" });
    }
    const apiUrl = process.env.AI_API_BASE_URL || "https://api.openai.com/v1/chat/completions";
    let response: globalThis.Response;
    try {
      response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.AI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: AI_MODEL,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: [
                "You are an evidence-grounded resume editor. Return JSON only: {\"suggestions\":[...]}.",
                "Tailor rewrites specifically to the target job's title, company, and complete job description, highlighting relevant skills, experience, and projects.",
                "Do not invent or imply skills, tools, employers, education, dates, responsibilities, outcomes, metrics, certifications, or achievements.",
                "Rewrite only the exact source text supplied. Preserve its facts and scope; do not add new claims.",
                "A suggestion must cite one source exactly by section, entryId, field, and originalText.",
                "Only suggest a professional summary or an existing entry description. Never add, remove, or claim a skill.",
                "Keep each suggestion under 900 characters, provide a short reason, and return at most 8 suggestions.",
                "Each item: {section,entryId,field,originalText,suggestedText,reason}. Use entryId null for summary.",
              ].join(" "),
            },
            {
              role: "user",
              content: JSON.stringify({
                jobTitle: typeof jobTitle === "string" ? jobTitle.trim() : "",
                jobCompany: typeof jobCompany === "string" ? jobCompany.trim() : "",
                jobDescription: jobDescription.trim(),
                editableSources: sources,
              }),
            },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      return res.status(502).json({ success: false, message: "The AI provider could not be reached. Try again shortly." });
    }
    if (!response.ok) {
      return res.status(502).json({ success: false, message: "The AI provider rejected the request. Check backend AI configuration." });
    }
    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = payload.choices?.[0]?.message?.content;
    if (typeof rawContent !== "string") {
      return res.status(502).json({ success: false, message: "The AI provider returned an unsupported response" });
    }

    const parsed = JSON.parse(rawContent.replace(/^```(?:json)?\s*|\s*```$/g, "")) as {
      suggestions?: unknown;
    };
    const suggestions = validateSuggestions(parsed.suggestions, sources);
    res.json({ success: true, data: { suggestions, model: AI_MODEL } });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return res.status(502).json({ success: false, message: "The AI provider returned invalid suggestion data" });
    }
    next(error);
  }
});

router.post("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, content, jobContext } = req.body || {};
    if (!validTitle(title) || !isResumeContent(content) || !isJobContext(jobContext)) {
      return res.status(400).json({ success: false, message: "Resume title, content, or job context is invalid" });
    }
    const resume = await Resume.create({ userId: req.userId, title: title.trim(), content, jobContext });
    res.status(201).json({ success: true, data: resume });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid resume ID format" });
    }
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.userId });
    if (!resume) return res.status(404).json({ success: false, message: "Resume not found" });
    res.json({ success: true, data: resume });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid resume ID format" });
    }
    const { title, content, jobContext } = req.body || {};
    if (!validTitle(title) || !isResumeContent(content) || !isJobContext(jobContext)) {
      return res.status(400).json({ success: false, message: "Resume title, content, or job context is invalid" });
    }
    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: { title: title.trim(), content, jobContext } },
      { returnDocument: "after", runValidators: true }
    );
    if (!resume) return res.status(404).json({ success: false, message: "Resume not found" });
    res.json({ success: true, data: resume });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid resume ID format" });
    }
    const result = await Resume.deleteOne({ _id: req.params.id, userId: req.userId });
    if (!result.deletedCount) return res.status(404).json({ success: false, message: "Resume not found" });
    res.json({ success: true, data: { deleted: true } });
  } catch (error) {
    next(error);
  }
});

const validTitle = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.trim().length <= 120;

const isJobContext = (value: unknown): value is IResumeJobContext | null => {
  if (value === null || value === undefined) return true;
  if (!value || typeof value !== "object") return false;
  const context = value as Record<string, unknown>;
  return ["jobId", "title", "company", "description"].every((key) => typeof context[key] === "string") &&
    String(context.title).length <= 180 &&
    String(context.company).length <= 160 &&
    String(context.description).length <= 50000;
};

const isResumeEntry = (value: unknown): value is IResumeEntry => {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return ["id", "title", "organization", "date", "location", "description"].every(
    (key) => typeof entry[key] === "string"
  ) && String(entry.description).length <= 6000 &&
    ["id", "title", "organization", "date", "location"].every((key) => String(entry[key]).length <= 240);
};

const isResumeContent = (value: unknown): value is IResumeContent => {
  if (!value || typeof value !== "object") return false;
  const content = value as Record<string, unknown>;
  const personal = content.personal;
  if (!personal || typeof personal !== "object") return false;
  const personalFields = personal as Record<string, unknown>;
  const arrays = ["skills", ...entrySections];
  const customSections = content.customSections;
  const customIds = Array.isArray(customSections)
    ? customSections.map((section) => section && typeof section === "object" ? (section as Record<string, unknown>).id : "")
    : [];
  const validOrder = new Set([...allowedSections, ...customIds.map((id) => `custom:${String(id)}`)]);
  return ["name", "email", "phone", "location", "linkedin", "portfolio"].every(
    (field) => typeof personalFields[field] === "string" && String(personalFields[field]).length <= 500
  ) &&
    typeof content.summary === "string" &&
    content.summary.length <= 6000 &&
    arrays.every((field) => Array.isArray(content[field]) && (content[field] as unknown[]).length <= 60) &&
    (content.skills as unknown[]).every((skill) => typeof skill === "string" && skill.length <= 120) &&
    entrySections.every((field) => (content[field] as unknown[]).every(isResumeEntry)) &&
    Array.isArray(customSections) &&
    customSections.length <= 8 &&
    customSections.every((section) => {
      if (!section || typeof section !== "object") return false;
      const custom = section as Record<string, unknown>;
      return typeof custom.id === "string" && /^[a-zA-Z0-9-]{1,60}$/.test(custom.id) &&
        typeof custom.title === "string" && custom.title.trim().length > 0 && custom.title.length <= 80 &&
        Array.isArray(custom.entries) && custom.entries.length <= 40 &&
        custom.entries.every(isResumeEntry);
    }) &&
    Array.isArray(content.sectionOrder) &&
    content.sectionOrder.every((section) => typeof section === "string" && validOrder.has(section)) &&
    content.sectionOrder.length <= allowedSections.length + 8 &&
    (content.template === undefined ||
      (typeof content.template === "string" && allowedTemplates.has(content.template)));
};

const getEditableSources = (content: IResumeContent) => [
  ...(content.summary.trim()
    ? [{ section: "summary", entryId: null, field: "summary", originalText: content.summary }]
    : []),
  ...entrySections.flatMap((section) =>
    (content[section as keyof Pick<IResumeContent, "education" | "projects" | "experience" | "certifications" | "achievements">] as IResumeEntry[])
      .filter((entry) => entry.description.trim())
      .map((entry) => ({
        section,
        entryId: entry.id,
        field: "description",
        originalText: entry.description,
      }))
  ),
  ...content.customSections.flatMap((custom) =>
      custom.entries.filter((entry) => entry.description.trim()).map((entry) => ({
        section: `custom:${custom.id}`,
        entryId: entry.id,
        field: "description",
        originalText: entry.description,
      }))
  ),
];

const validateSuggestions = (value: unknown, sources: ReturnType<typeof getEditableSources>) => {
  if (!Array.isArray(value)) return [];
  const validSources = new Map(
    sources.map((source) => [`${source.section}:${source.entryId || ""}:${source.originalText}`, source])
  );
  const seen = new Set<string>();
  return value.slice(0, 8).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const suggestion = item as Record<string, unknown>;
    if (
      typeof suggestion.section !== "string" ||
      typeof suggestion.field !== "string" ||
      typeof suggestion.originalText !== "string" ||
      typeof suggestion.suggestedText !== "string" ||
      typeof suggestion.reason !== "string" ||
      suggestion.suggestedText.trim().length === 0 ||
      suggestion.suggestedText.length > 900 ||
      suggestion.reason.length > 500
    ) return [];
    const entryId = suggestion.entryId === null ? null : String(suggestion.entryId || "");
    const key = `${suggestion.section}:${entryId || ""}:${suggestion.originalText}`;
    const source = validSources.get(key);
    if (!source || source.field !== suggestion.field || seen.has(key)) return [];
    seen.add(key);
    return [{
      section: source.section,
      entryId: source.entryId,
      field: source.field,
      originalText: source.originalText,
      suggestedText: suggestion.suggestedText.trim(),
      reason: suggestion.reason.trim(),
    }];
  });
};

export default router;
