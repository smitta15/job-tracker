import { ResumeContent, ResumeTemplateId } from "../types";

export type ActiveResumeTemplateId =
  | "ats-classic"
  | "ats-modern"
  | "ats-executive"
  | "ats-minimal"
  | "ats-technical";

export interface ResumeTemplateSpec {
  id: ActiveResumeTemplateId;
  name: string;
  badge: string;
  description: string;
  previewFont: string;
  accentHex: string;
  mutedHex: string;
  headerAlign: "left" | "center";
  topAccentBar?: boolean;
  doubleHeaderRule?: boolean;
  compact?: boolean;
  dateMonospace?: boolean;
  pdf: {
    font: "helvetica" | "times";
    dateFont?: "helvetica" | "times" | "courier";
    accentRgb: [number, number, number];
    bodyRgb: [number, number, number];
    mutedRgb: [number, number, number];
    marginMm: number;
    nameSize: number;
    sectionSize: number;
    entryTitleSize: number;
    bodySize: number;
    metaSize: number;
    sectionRuleWeight: number;
    skillsSeparator: string;
  };
}

export const RESUME_TEMPLATES: ResumeTemplateSpec[] = [
  {
    id: "ats-classic",
    name: "Classic Serif",
    badge: "Traditional · ATS",
    description: "Centered header, serif typography, and classic horizontal dividers ideal for corporate & senior roles.",
    previewFont: "Georgia, 'Times New Roman', Times, serif",
    accentHex: "#1c2430",
    mutedHex: "#4e5662",
    headerAlign: "center",
    pdf: {
      font: "times",
      accentRgb: [28, 36, 48],
      bodyRgb: [32, 37, 45],
      mutedRgb: [78, 86, 98],
      marginMm: 16,
      nameSize: 19,
      sectionSize: 10.5,
      entryTitleSize: 10,
      bodySize: 9.5,
      metaSize: 9,
      sectionRuleWeight: 0.3,
      skillsSeparator: ", ",
    },
  },
  {
    id: "ats-modern",
    name: "Modern Sans",
    badge: "Tech & Product",
    description: "Left-aligned layout with crisp navy accents and clean sans-serif hierarchy built for modern ATS.",
    previewFont: "Arial, Helvetica, sans-serif",
    accentHex: "#1e3a8a",
    mutedHex: "#4b5563",
    headerAlign: "left",
    topAccentBar: true,
    pdf: {
      font: "helvetica",
      accentRgb: [30, 58, 138],
      bodyRgb: [31, 41, 55],
      mutedRgb: [75, 85, 99],
      marginMm: 15,
      nameSize: 20,
      sectionSize: 10,
      entryTitleSize: 9.8,
      bodySize: 9.2,
      metaSize: 8.6,
      sectionRuleWeight: 0.35,
      skillsSeparator: ", ",
    },
  },
  {
    id: "ats-executive",
    name: "Executive Slate",
    badge: "Leadership",
    description: "Structured leadership layout with double header rule, bold section dividers, and balanced spacing.",
    previewFont: "Arial, Helvetica, sans-serif",
    accentHex: "#0f172a",
    mutedHex: "#475569",
    headerAlign: "left",
    doubleHeaderRule: true,
    pdf: {
      font: "helvetica",
      accentRgb: [15, 23, 42],
      bodyRgb: [30, 41, 59],
      mutedRgb: [71, 85, 105],
      marginMm: 16,
      nameSize: 21,
      sectionSize: 10,
      entryTitleSize: 10,
      bodySize: 9.3,
      metaSize: 8.7,
      sectionRuleWeight: 0.5,
      skillsSeparator: "  |  ",
    },
  },
  {
    id: "ats-minimal",
    name: "ATS Minimalist",
    badge: "1-Page Compact",
    description: "High-density monochrome layout designed for maximum parser accuracy and single-page resumes.",
    previewFont: "Arial, Helvetica, sans-serif",
    accentHex: "#111827",
    mutedHex: "#4b5563",
    headerAlign: "center",
    compact: true,
    pdf: {
      font: "helvetica",
      accentRgb: [17, 24, 39],
      bodyRgb: [24, 24, 27],
      mutedRgb: [75, 85, 99],
      marginMm: 13,
      nameSize: 17.5,
      sectionSize: 9.5,
      entryTitleSize: 9.2,
      bodySize: 8.8,
      metaSize: 8.3,
      sectionRuleWeight: 0.22,
      skillsSeparator: ", ",
    },
  },
  {
    id: "ats-technical",
    name: "Technical Pro",
    badge: "Engineering",
    description: "Crisp teal-slate accents with monospace dates and structured skill/project scannability.",
    previewFont: "Arial, Helvetica, sans-serif",
    accentHex: "#0f4c5c",
    mutedHex: "#475569",
    headerAlign: "left",
    dateMonospace: true,
    pdf: {
      font: "helvetica",
      dateFont: "courier",
      accentRgb: [15, 76, 92],
      bodyRgb: [30, 41, 59],
      mutedRgb: [71, 85, 105],
      marginMm: 15,
      nameSize: 19.5,
      sectionSize: 9.8,
      entryTitleSize: 9.6,
      bodySize: 9.1,
      metaSize: 8.5,
      sectionRuleWeight: 0.35,
      skillsSeparator: ", ",
    },
  },
];

export const normalizeTemplateId = (template?: ResumeTemplateId | string): ActiveResumeTemplateId => {
  if (template === "classic") return "ats-classic";
  if (template === "modern") return "ats-modern";
  const matched = RESUME_TEMPLATES.find((item) => item.id === template);
  return matched ? matched.id : "ats-modern";
};

export const getResumeTemplate = (template?: ResumeTemplateId | string): ResumeTemplateSpec => {
  const id = normalizeTemplateId(template);
  return RESUME_TEMPLATES.find((item) => item.id === id) || RESUME_TEMPLATES[1];
};

export const ATS_SECTION_HEADINGS: Record<string, string> = {
  summary: "Professional Summary",
  experience: "Work Experience",
  projects: "Projects",
  education: "Education",
  skills: "Skills",
  certifications: "Certifications",
  achievements: "Achievements",
};

export interface AtsCheckItem {
  id: string;
  label: string;
  passed: boolean;
  tip: string;
}

export const evaluateAtsReadiness = (content: ResumeContent): {
  passedCount: number;
  totalCount: number;
  score: number;
  checks: AtsCheckItem[];
} => {
  const hasContact = Boolean(
    content.personal.name.trim() &&
    content.personal.email.trim() &&
    (content.personal.phone.trim() || content.personal.linkedin.trim())
  );
  const hasSummary = content.summary.trim().length >= 60;
  const allEntries = [
    ...content.experience,
    ...content.projects,
    ...content.education,
    ...content.certifications,
    ...content.achievements,
    ...content.customSections.flatMap((section) => section.entries),
  ];
  const hasExperienceOrProjects = content.experience.length > 0 || content.projects.length > 0;
  const hasStructuredBullets = allEntries.some((entry) => entry.description.trim().length >= 30);
  const hasMetrics = allEntries.some((entry) => /\b\d+(?:\.\d+)?%|\$\d+|\b\d+\+\b|\b\d{2,}\b/.test(entry.description));
  const hasSkills = content.skills.length >= 4;

  const checks: AtsCheckItem[] = [
    {
      id: "contact",
      label: "Complete contact header",
      passed: hasContact,
      tip: "Include full name, email, and phone or LinkedIn URL.",
    },
    {
      id: "summary",
      label: "Targeted summary",
      passed: hasSummary,
      tip: "Add a 2–3 sentence professional summary (60+ characters).",
    },
    {
      id: "experience",
      label: "Experience or projects",
      passed: hasExperienceOrProjects,
      tip: "Add at least one work experience or project entry.",
    },
    {
      id: "bullets",
      label: "Detailed bullet points",
      passed: hasStructuredBullets,
      tip: "Use clear bullet lines describing scope and responsibilities.",
    },
    {
      id: "metrics",
      label: "Measurable outcomes",
      passed: hasMetrics,
      tip: "Include factual numbers, percentages, or scale where accurate.",
    },
    {
      id: "skills",
      label: "ATS-parseable skills",
      passed: hasSkills,
      tip: "List at least 4 relevant technical or domain skills.",
    },
  ];

  const passedCount = checks.filter((item) => item.passed).length;
  const totalCount = checks.length;
  const score = Math.round((passedCount / totalCount) * 100);
  return { passedCount, totalCount, score, checks };
};
