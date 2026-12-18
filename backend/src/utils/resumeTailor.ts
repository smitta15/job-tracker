import { IResumeContent, IResumeEntry } from "../models/Resume";
import { findSkillsInText } from "../services/matching.service";
import { normalize } from "./text";

const COMMON_TECH_SKILLS = [
  "JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "Go", "Rust", "PHP", "Ruby", "Kotlin", "Swift",
  "React", "Angular", "Vue", "Next.js", "Node.js", "Node", "Express", "Django", "Flask", "Spring Boot",
  "HTML", "CSS", "Tailwind CSS", "Redux", "GraphQL", "REST APIs", "REST API",
  "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch",
  "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform", "Jenkins", "CI/CD", "Git", "Linux",
  "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "Pandas", "Scikit-learn",
  "Microservices", "System Design", "Agile", "Scrum", "Jest", "Cypress", "Playwright",
  "Figma", "Flutter", "React Native", "Power BI", "Tableau", "Excel",
];

export interface CandidateProfile {
  name?: string;
  email?: string;
  location?: string;
  role?: string;
  skills?: string[];
  experienceYears?: number | null;
  education?: string;
}

export interface TailoredResumeResult {
  content: IResumeContent;
  highlightedSkills: string[];
  highlightedExperienceIds: string[];
  highlightedProjectIds: string[];
  tailoringNotes: string;
}

export const extractJobKeywords = (
  jobTitle: string,
  jobDescription: string,
  candidateSkills: string[] = []
): { jobSkills: string[]; titleTerms: string[]; focusLines: string[] } => {
  const combined = `${jobTitle}\n${jobDescription}`;
  const vocabulary = Array.from(new Set([...candidateSkills, ...COMMON_TECH_SKILLS]));
  const jobSkills = findSkillsInText(combined, vocabulary);

  const stopWords = new Set([
    "and", "the", "for", "with", "that", "this", "from", "will", "your", "you", "are", "our",
    "have", "has", "work", "team", "role", "position", "experience", "skills", "looking",
    "required", "preferred", "responsibilities", "qualifications", "about", "company",
  ]);
  const titleTerms = Array.from(
    new Set(
      normalize(jobTitle)
        .trim()
        .split(/\s+/)
        .filter((word) => word.length >= 3 && !stopWords.has(word))
    )
  );

  const focusLines = jobDescription
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•●▪◦*-]\s*/, "").trim())
    .filter((line) => line.length >= 25 && line.length <= 220)
    .filter((line) =>
      /\b(build|develop|design|implement|architect|collaborate|lead|maintain|optimize|deploy|manage|experience with|proficiency in|knowledge of)\b/i.test(line)
    )
    .slice(0, 4);

  return { jobSkills, titleTerms, focusLines };
};

export const hydrateResumeWithProfile = (
  content: IResumeContent,
  profile: CandidateProfile
): IResumeContent => {
  const next: IResumeContent = {
    ...content,
    personal: { ...content.personal },
    skills: [...content.skills],
    education: content.education.map((entry) => ({ ...entry })),
    projects: content.projects.map((entry) => ({ ...entry })),
    experience: content.experience.map((entry) => ({ ...entry })),
    certifications: content.certifications.map((entry) => ({ ...entry })),
    achievements: content.achievements.map((entry) => ({ ...entry })),
    customSections: content.customSections.map((section) => ({
      ...section,
      entries: section.entries.map((entry) => ({ ...entry })),
    })),
    sectionOrder: [...content.sectionOrder],
  };

  if (!next.personal.name.trim() && profile.name?.trim()) {
    next.personal.name = profile.name.trim().slice(0, 500);
  }
  if (!next.personal.email.trim() && profile.email?.trim()) {
    next.personal.email = profile.email.trim().slice(0, 500);
  }
  if (!next.personal.location.trim() && profile.location?.trim()) {
    next.personal.location = profile.location.trim().slice(0, 500);
  }

  if (profile.skills?.length) {
    const existingLower = new Set(next.skills.map((s) => s.toLowerCase()));
    for (const skill of profile.skills) {
      const trimmed = skill.trim();
      if (trimmed && !existingLower.has(trimmed.toLowerCase()) && next.skills.length < 60) {
        next.skills.push(trimmed);
        existingLower.add(trimmed.toLowerCase());
      }
    }
  }

  if (next.education.length === 0 && profile.education?.trim()) {
    next.education.push({
      id: "edu-profile-1",
      title: profile.education.trim().slice(0, 240),
      organization: "",
      date: "",
      location: profile.location?.trim().slice(0, 240) || "",
      description: "",
    });
  }

  return next;
};

const scoreEntryRelevance = (
  entry: IResumeEntry,
  jobSkills: string[],
  titleTerms: string[]
): { score: number; matchedTerms: string[] } => {
  const entryText = `${entry.title} ${entry.organization} ${entry.description}`;
  const matchedSkills = findSkillsInText(entryText, jobSkills);
  const normalizedEntry = normalize(entryText);
  const matchedTitleTerms = titleTerms.filter((term) => normalizedEntry.includes(` ${term} `));
  return {
    score: matchedSkills.length * 3 + matchedTitleTerms.length,
    matchedTerms: Array.from(new Set([...matchedSkills, ...matchedTitleTerms])),
  };
};

export const buildTailoredResumeFallback = (params: {
  content: IResumeContent;
  jobTitle: string;
  jobCompany: string;
  jobDescription: string;
  profile: CandidateProfile;
}): TailoredResumeResult => {
  const hydrated = hydrateResumeWithProfile(params.content, params.profile);
  const jobTitle = params.jobTitle.trim() || "Target Role";
  const jobCompany = params.jobCompany.trim();
  const { jobSkills, titleTerms, focusLines } = extractJobKeywords(
    jobTitle,
    params.jobDescription,
    hydrated.skills
  );

  // Prioritize skills matching the job description first
  const jobSkillLookup = new Set(jobSkills.map((s) => s.toLowerCase()));
  const matchedCandidateSkills = hydrated.skills.filter((s) => jobSkillLookup.has(s.toLowerCase()));
  const otherCandidateSkills = hydrated.skills.filter((s) => !jobSkillLookup.has(s.toLowerCase()));
  hydrated.skills = [...matchedCandidateSkills, ...otherCandidateSkills].slice(0, 60);

  // Rank experience and projects by relevance to the selected job
  const rankedExperience = hydrated.experience.map((entry, index) => ({
    entry,
    index,
    relevance: scoreEntryRelevance(entry, jobSkills, titleTerms),
  }));
  rankedExperience.sort((a, b) => b.relevance.score - a.relevance.score || a.index - b.index);
  hydrated.experience = rankedExperience.map((item) => item.entry);

  const rankedProjects = hydrated.projects.map((entry, index) => ({
    entry,
    index,
    relevance: scoreEntryRelevance(entry, jobSkills, titleTerms),
  }));
  rankedProjects.sort((a, b) => b.relevance.score - a.relevance.score || a.index - b.index);
  hydrated.projects = rankedProjects.map((item) => item.entry);

  const highlightedExperienceIds = rankedExperience
    .filter((item) => item.relevance.score > 0)
    .map((item) => item.entry.id);
  const highlightedProjectIds = rankedProjects
    .filter((item) => item.relevance.score > 0)
    .map((item) => item.entry.id);

  // Build a job-specific professional summary grounded in candidate skills/background & job requirements
  const expYearsText =
    typeof params.profile.experienceYears === "number" && params.profile.experienceYears > 0
      ? ` with ${params.profile.experienceYears}+ years of experience`
      : "";
  const companyPhrase = jobCompany ? ` at ${jobCompany}` : "";
  const highlightedList = matchedCandidateSkills.slice(0, 6);
  const skillsPhrase = highlightedList.length
    ? ` Core strengths aligned with this role include ${highlightedList.join(", ")}.`
    : hydrated.skills.length
      ? ` Technical background includes ${hydrated.skills.slice(0, 5).join(", ")}.`
      : "";
  const focusPhrase = focusLines.length
    ? ` Focused on delivering ${focusLines[0].replace(/\.$/, "").toLowerCase()}.`
    : "";

  const baseSummary = hydrated.summary.trim();
  const tailoredLead = `${jobTitle} candidate${expYearsText} targeting the ${jobTitle} position${companyPhrase}.${skillsPhrase}${focusPhrase}`;
  hydrated.summary = (baseSummary
    ? `${tailoredLead}\n${baseSummary}`
    : tailoredLead
  ).slice(0, 6000);

  const notesParts: string[] = [];
  notesParts.push(`Tailored for ${jobTitle}${companyPhrase}`);
  if (highlightedList.length) {
    notesParts.push(`highlighted ${highlightedList.length} matching skill${highlightedList.length === 1 ? "" : "s"} (${highlightedList.slice(0, 4).join(", ")})`);
  }
  if (highlightedExperienceIds.length) {
    notesParts.push(`prioritized ${highlightedExperienceIds.length} relevant experience entr${highlightedExperienceIds.length === 1 ? "y" : "ies"}`);
  }
  if (highlightedProjectIds.length) {
    notesParts.push(`prioritized ${highlightedProjectIds.length} relevant project${highlightedProjectIds.length === 1 ? "" : "s"}`);
  }

  return {
    content: hydrated,
    highlightedSkills: matchedCandidateSkills,
    highlightedExperienceIds,
    highlightedProjectIds,
    tailoringNotes: `${notesParts.join("; ")}.`,
  };
};

export const mergeAiTailoredResume = (
  base: IResumeContent,
  aiPayload: unknown,
  jobTitle: string,
  jobDescription: string
): { content: IResumeContent; highlightedSkills: string[]; tailoringNotes: string } => {
  const result: IResumeContent = {
    ...base,
    personal: { ...base.personal },
    skills: [...base.skills],
    education: base.education.map((entry) => ({ ...entry })),
    projects: base.projects.map((entry) => ({ ...entry })),
    experience: base.experience.map((entry) => ({ ...entry })),
    certifications: base.certifications.map((entry) => ({ ...entry })),
    achievements: base.achievements.map((entry) => ({ ...entry })),
    customSections: base.customSections.map((section) => ({
      ...section,
      entries: section.entries.map((entry) => ({ ...entry })),
    })),
    sectionOrder: [...base.sectionOrder],
  };

  const payload = (aiPayload && typeof aiPayload === "object" ? aiPayload : {}) as Record<string, unknown>;

  if (typeof payload.summary === "string" && payload.summary.trim()) {
    result.summary = payload.summary.trim().slice(0, 6000);
  }

  const { jobSkills } = extractJobKeywords(jobTitle, jobDescription, result.skills);
  const jobSkillSet = new Set(jobSkills.map((s) => s.toLowerCase()));

  if (Array.isArray(payload.skills)) {
    const allowedSkillSet = new Set(result.skills.map((s) => s.toLowerCase()));
    const aiSkills = payload.skills
      .filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
      .map((item) => item.trim().slice(0, 120))
      .filter((item) => allowedSkillSet.size === 0 || allowedSkillSet.has(item.toLowerCase()));
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const skill of [...aiSkills, ...result.skills]) {
      const lower = skill.toLowerCase();
      if (!seen.has(lower) && merged.length < 60) {
        seen.add(lower);
        merged.push(skill);
      }
    }
    result.skills = [
      ...merged.filter((s) => jobSkillSet.has(s.toLowerCase())),
      ...merged.filter((s) => !jobSkillSet.has(s.toLowerCase())),
    ].slice(0, 60);
  }

  const mergeEntries = (existing: IResumeEntry[], incoming: unknown): IResumeEntry[] => {
    if (!Array.isArray(incoming) || existing.length === 0) return existing;
    const byId = new Map(existing.map((entry) => [entry.id, entry]));
    const updated: IResumeEntry[] = [];
    const seenIds = new Set<string>();

    for (const item of incoming) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const id = typeof record.id === "string" ? record.id : "";
      const original = byId.get(id);
      if (!original || seenIds.has(id)) continue;
      seenIds.add(id);
      updated.push({
        ...original,
        description:
          typeof record.description === "string" && record.description.trim()
            ? record.description.trim().slice(0, 6000)
            : original.description,
      });
    }

    for (const entry of existing) {
      if (!seenIds.has(entry.id)) {
        updated.push(entry);
      }
    }
    return updated;
  };

  result.experience = mergeEntries(result.experience, payload.experience);
  result.projects = mergeEntries(result.projects, payload.projects);

  const highlightedSkills = result.skills.filter((s) => jobSkillSet.has(s.toLowerCase()));
  const tailoringNotes =
    typeof payload.tailoringNotes === "string" && payload.tailoringNotes.trim()
      ? payload.tailoringNotes.trim().slice(0, 500)
      : `Tailored summary, prioritized ${highlightedSkills.length} matching skills, and aligned experience & projects to the selected job.`;

  return { content: result, highlightedSkills, tailoringNotes };
};
