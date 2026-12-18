import { ResumeContent, ResumeEntry, ResumeJobContext } from "../types";

export const RESUME_SECTION_ORDER = [
  "summary",
  "experience",
  "projects",
  "education",
  "skills",
  "certifications",
  "achievements",
];

export const createEmptyResume = (): ResumeContent => ({
  personal: { name: "", email: "", phone: "", location: "", linkedin: "", portfolio: "" },
  summary: "",
  skills: [],
  education: [],
  projects: [],
  experience: [],
  certifications: [],
  achievements: [],
  customSections: [],
  sectionOrder: [...RESUME_SECTION_ORDER],
});

export const createEmptyEntry = (): ResumeEntry => ({
  id: globalThis.crypto?.randomUUID?.() || `entry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  title: "",
  organization: "",
  date: "",
  location: "",
  description: "",
});

export const pdfTextItemsToLines = (items: unknown[]): string => {
  const positioned = items.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const value = item as Record<string, unknown>;
    if (typeof value.str !== "string" || !Array.isArray(value.transform)) return [];
    const x = value.transform[4];
    const y = value.transform[5];
    if (typeof x !== "number" || typeof y !== "number") return [];
    return [{ x, y, text: value.str.trim() }];
  }).filter((item) => item.text);

  positioned.sort((left, right) => right.y - left.y || left.x - right.x);
  const lines: Array<{ y: number; items: typeof positioned }> = [];
  for (const item of positioned) {
    const line = lines.find((candidate) => Math.abs(candidate.y - item.y) <= 3);
    if (line) line.items.push(item);
    else lines.push({ y: item.y, items: [item] });
  }
  return lines
    .sort((left, right) => right.y - left.y)
    .map((line) => line.items.sort((left, right) => left.x - right.x).map((item) => item.text).join(" "))
    .join("\n");
}

const sectionMatchers: Array<[keyof Pick<ResumeContent, "education" | "experience" | "projects" | "certifications" | "achievements">, RegExp]> = [
  ["education", /^(education(?:\s+and\s+qualifications?)?|academic background|academic qualifications|qualifications?)\s*:?$/i],
  ["experience", /^(experience|work experience|employment|professional history|work history|internships?|internship experience|work\s*&\s*internship experience)\s*:?$/i],
  ["projects", /^(projects?|academic projects|selected projects|portfolio)\s*:?$/i],
  ["certifications", /^(certifications?|licenses?|certificates?)\s*:?$/i],
  ["achievements", /^(achievements?|awards?|honors?(?:\s+and\s+awards?)?|accomplishments?|publications?)\s*:?$/i],
];

const isSkillHeading = (line: string): boolean =>
  /^(technical\s+)?skills?(?:\s*(?:&|and|\/)\s*(?:tools?|technologies|competencies))?$/i.test(line.trim());

const isHeading = (line: string): boolean =>
  sectionMatchers.some(([, matcher]) => matcher.test(line.trim())) ||
  /^(resume|curriculum vitae|cv|contact(?: information)?|professional\s+summary|summary|profile|objective)\s*:?$/i.test(line.trim()) ||
  isSkillHeading(line);

const cleanLine = (line: string): string =>
  line.replace(/^[\s•●▪◦*–—-]+/, "").replace(/\s+/g, " ").trim();

const buildEntries = (lines: string[]): ResumeEntry[] => {
  const clean = lines.map((raw) => ({ raw: raw.trim(), value: cleanLine(raw) })).filter(({ value }) => Boolean(value));
  if (!clean.length) return [];
  const result: ResumeEntry[] = [];
  let current = createEmptyEntry();
  const flush = () => {
    if (current.title || current.organization || current.description) result.push(current);
    current = createEmptyEntry();
  };
  for (const { raw, value: line } of clean) {
    const isBullet = /^[•●▪◦*-]/.test(raw);
    if (!isBullet && current.title && current.description && line.length < 110) flush();
    if (!current.title && !isBullet) {
      current.title = line;
      const year = line.match(/\b(?:19|20)\d{2}\s*(?:[-–—]\s*(?:(?:19|20)\d{2}|present|current))?\b/i);
      if (year) current.date = year[0];
    } else {
      current.description += `${current.description ? "\n" : ""}${line}`;
    }
  }
  flush();
  return result.length ? result : [{ ...createEmptyEntry(), description: clean.join("\n") }];
};

export const parseResumeText = (rawText: string): ResumeContent => {
  const lines = rawText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const content = createEmptyResume();
  if (!lines.length) return content;

  const labeledValue = (labels: string): string => {
    const match = rawText.match(new RegExp(`(?:${labels})\\s*[:|—-]\\s*([^\\n|]+)`, "i"));
    return match?.[1]?.trim() || "";
  };
  const firstNameLine = lines.find((line) => !isHeading(line) && !/@|https?:|linkedin\.com/i.test(line));
  content.personal.name = (labeledValue("full name|name") || firstNameLine || "").slice(0, 120);
  content.personal.email = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || labeledValue("email|e-mail");
  content.personal.phone = rawText.match(/(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d[\d\s().-]{6,}\d/)?.[0]?.trim() || labeledValue("phone|mobile|telephone");
  content.personal.location = labeledValue("location|address|based in");
  content.personal.linkedin = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s)>,]+/i)?.[0] || labeledValue("linkedin");
  content.personal.portfolio = rawText.match(/https?:\/\/(?!www\.)[^\s)>,]+/i)?.[0] || labeledValue("portfolio|website");

  const sections = new Map<string, string[]>();
  let currentSection = "summary";
  sections.set("summary", []);
  for (const line of lines) {
    const matched = sectionMatchers.find(([, matcher]) => matcher.test(line));
    if (matched) {
      currentSection = matched[0];
      sections.set(currentSection, []);
      continue;
    }
    if (isSkillHeading(line)) {
      currentSection = "skills";
      sections.set(currentSection, []);
      continue;
    }
    if (/^(professional\s+)?summary$|^profile$|^objective$/i.test(line)) {
      currentSection = "summary";
      sections.set(currentSection, []);
      continue;
    }
    const contactLine = /@|https?:\/\/|linkedin\.com/i.test(line) ||
      /^(name|full name|email|e-mail|phone|mobile|telephone|location|address|linkedin|portfolio|website)\s*[:|]/i.test(line) ||
      Boolean(content.personal.phone && line.includes(content.personal.phone));
    if (!contactLine) sections.get(currentSection)?.push(line);
  }

  const summaryLines = (sections.get("summary") || []).filter((line) =>
    cleanLine(line) !== content.personal.name &&
    cleanLine(line) !== content.personal.email &&
    cleanLine(line) !== content.personal.phone &&
    cleanLine(line) !== content.personal.location
  );
  content.summary = summaryLines.map(cleanLine).join(" ").slice(0, 6000);
  const skillsLines = sections.get("skills") || [];
  content.skills = [...new Set(
    skillsLines
      .join(",")
      .split(/[,;|•\n]/)
      .map(cleanLine)
      .filter((skill) => skill && skill.length <= 80)
  )].slice(0, 60);
  for (const [section] of sectionMatchers) {
    content[section] = buildEntries(sections.get(section) || []);
  }
  return content;
};

const skillVocabulary = [
  "JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "Go", "Rust", "PHP", "Ruby",
  "React", "Angular", "Vue", "Next.js", "Node.js", "Express", "Django", "Flask", "Spring Boot",
  "HTML", "CSS", "Tailwind CSS", "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "GraphQL",
  "REST APIs", "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform", "Jenkins", "Git",
  "Linux", "Machine Learning", "TensorFlow", "PyTorch", "Pandas", "Figma", "Swift", "Kotlin",
  "Flutter", "React Native", "Power BI", "Tableau", "Excel", "Salesforce",
];

const hasSkill = (text: string, skill: string): boolean => {
  const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^a-z0-9+#])${escaped}($|[^a-z0-9+#])`, "i").test(text);
};

export const analyzeResumeMatch = (resume: ResumeContent, jobDescription: string) => {
  const requirements = skillVocabulary.filter((skill) => hasSkill(jobDescription, skill));
  const resumeText = [
    ...resume.skills,
    resume.summary,
    ...["education", "experience", "projects", "certifications", "achievements"].flatMap((key) =>
      (resume[key as keyof ResumeContent] as ResumeEntry[]).flatMap((entry) => [
        entry.title, entry.organization, entry.description,
      ])
    ),
  ].join(" ");
  const matchingSkills = requirements.filter((skill) =>
    resume.skills.some((candidate) => hasSkill(candidate, skill)) || hasSkill(resumeText, skill)
  );
  const missingSkills = requirements.filter((skill) => !matchingSkills.includes(skill));
  const score = requirements.length ? Math.round((matchingSkills.length / requirements.length) * 100) : null;
  return {
    score,
    matchingSkills,
    missingSkills,
    explanation: requirements.length
      ? `Based on ${requirements.length} recognizable skills mentioned in the job description. This is a skills overlap estimate, not a prediction of hiring success.`
      : "This description does not mention enough recognizable technical skills for a useful overlap estimate.",
  };
};

const cleanJobDescription = (raw: string): string => {
  if (!raw) return "";
  if (!/<[a-z][\s\S]*>/i.test(raw)) return raw.trim();
  const withBreaks = raw
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n");
  if (typeof DOMParser !== "undefined") {
    return (
      new DOMParser()
        .parseFromString(withBreaks, "text/html")
        .body.textContent?.replace(/\n{3,}/g, "\n\n")
        .trim() || ""
    );
  }
  return withBreaks.replace(/<[^>]+>/g, " ").replace(/\n{3,}/g, "\n\n").trim();
};

export const makeJobContext = (job: {
  _id?: string;
  id?: string;
  title: string;
  company: string;
  description: string;
}): ResumeJobContext => ({
  jobId: job._id || job.id || "",
  title: job.title,
  company: job.company,
  description: cleanJobDescription(job.description || ""),
});
