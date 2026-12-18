const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildTailoredResumeFallback,
  mergeAiTailoredResume,
  extractJobKeywords,
} = require("../dist/utils/resumeTailor");
const { stripHtml } = require("../dist/utils/text");

const sampleResume = {
  personal: {
    name: "",
    email: "",
    phone: "555-0100",
    location: "",
    linkedin: "",
    portfolio: "",
  },
  summary: "Software developer with experience across web apps.",
  skills: ["Photoshop", "Python", "Docker", "React", "TypeScript"],
  education: [],
  projects: [
    {
      id: "proj-1",
      title: "Photo Gallery",
      organization: "Personal",
      date: "2023",
      location: "",
      description: "Built an image editor with Photoshop presets.",
    },
    {
      id: "proj-2",
      title: "Realtime Dashboard",
      organization: "Personal",
      date: "2024",
      location: "",
      description: "Built a React and TypeScript analytics dashboard backed by Docker.",
    },
  ],
  experience: [
    {
      id: "exp-1",
      title: "Graphic Intern",
      organization: "Studio A",
      date: "2022",
      location: "Remote",
      description: "Designed marketing banners.",
    },
    {
      id: "exp-2",
      title: "Frontend Engineer",
      organization: "Acme Corp",
      date: "2024",
      location: "Remote",
      description: "Developed React and TypeScript UI components and REST APIs.",
    },
  ],
  certifications: [],
  achievements: [],
  customSections: [],
  sectionOrder: ["summary", "experience", "projects", "education", "skills", "certifications", "achievements"],
};

test("tailors resume specifically to selected job title, company, and description", () => {
  const jobDescription =
    "We are hiring a Senior React Engineer to build scalable TypeScript web applications with Docker deployment pipelines.";
  const result = buildTailoredResumeFallback({
    content: sampleResume,
    jobTitle: "Senior React Engineer",
    jobCompany: "TechFlow",
    jobDescription,
    profile: {
      name: "Alex Rivera",
      email: "alex@example.com",
      location: "Bengaluru",
      skills: ["React", "TypeScript", "Node.js"],
      experienceYears: 3,
      education: "B.Tech in Computer Science",
    },
  });

  assert.equal(result.content.personal.name, "Alex Rivera");
  assert.equal(result.content.personal.email, "alex@example.com");
  assert.ok(result.content.summary.includes("Senior React Engineer"));
  assert.ok(result.content.summary.includes("TechFlow"));
  assert.deepEqual(result.highlightedSkills.slice(0, 3), ["Docker", "React", "TypeScript"]);
  assert.equal(result.content.skills[0], "Docker");
  assert.equal(result.content.experience[0].id, "exp-2");
  assert.equal(result.content.projects[0].id, "proj-2");
  assert.equal(result.content.education[0].title, "B.Tech in Computer Science");
});

test("mergeAiTailoredResume keeps valid grounded entries and prioritizes matching skills", () => {
  const merged = mergeAiTailoredResume(
    sampleResume,
    {
      summary: "Frontend Engineer specializing in React and TypeScript for TechFlow.",
      skills: ["TypeScript", "React", "FakeUnownedSkill"],
      experience: [{ id: "exp-2", description: "Led React & TypeScript UI delivery." }],
      projects: [{ id: "proj-2", description: "Engineered TypeScript dashboard." }],
      tailoringNotes: "Highlighted React & TypeScript work.",
    },
    "Frontend Engineer",
    "Looking for React and TypeScript experience."
  );

  assert.equal(merged.content.experience[0].id, "exp-2");
  assert.equal(merged.content.experience[0].description, "Led React & TypeScript UI delivery.");
  assert.equal(merged.content.projects[0].id, "proj-2");
  assert.ok(!merged.content.skills.includes("FakeUnownedSkill"));
  assert.deepEqual(merged.highlightedSkills, ["TypeScript", "React"]);
});

test("extractJobKeywords captures technical skills and requirement lines", () => {
  const extracted = extractJobKeywords(
    "Backend Engineer",
    "Responsibilities:\n- Build scalable REST APIs with Node.js and PostgreSQL.\n- Deploy microservices using Kubernetes.",
    ["Node.js"]
  );
  assert.ok(extracted.jobSkills.includes("Node.js"));
  assert.ok(extracted.jobSkills.includes("PostgreSQL"));
  assert.ok(extracted.jobSkills.includes("Kubernetes"));
  assert.ok(extracted.focusLines.length >= 1);
});

test("stripHtml preserves paragraph and bullet line breaks without truncating", () => {
  const html = "<p>First paragraph.</p><ul><li>Item one</li><li>Item two</li></ul><p>Closing notes.</p>";
  const plain = stripHtml(html);
  assert.ok(plain.includes("First paragraph."));
  assert.ok(plain.includes("• Item one"));
  assert.ok(plain.includes("• Item two"));
  assert.ok(plain.includes("\n"));
});
