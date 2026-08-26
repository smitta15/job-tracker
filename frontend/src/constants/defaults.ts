export const DEFAULT_ROLE = "Full Stack Developer";

export const DEFAULT_LOCATION = "India";

export const DEFAULT_SKILLS = ["React", "Python", "Node", "JavaScript", "Angular"];

export const ROLE_PLACEHOLDER = "e.g. Full Stack Developer";

export const LOCATION_PLACEHOLDER = "e.g. India";

export const SKILL_PLACEHOLDER = "Add a skill and press Enter (e.g. TypeScript)";

export const SEARCH_PLACEHOLDER = "Search saved jobs by title or company...";

export const ROLE_SUGGESTIONS = [
  "Full Stack Developer",
  "Frontend Developer",
  "Backend Developer",
  "Software Engineer",
  "Data Analyst",
  "DevOps Engineer",
];

export const SKILL_SUGGESTIONS = [
  "TypeScript", "MongoDB", "Express", "Java", "Spring Boot",
  "Django", "SQL", "AWS", "Docker", "Next.js", "Redux", "REST API",
];

// Alias table: every variant maps to its canonical display name.
// Used so "node.js", "nodejs" and "NODE" all match the skill "Node".
export const SKILL_ALIASES: Record<string, string[]> = {
  React: ["react", "react.js", "reactjs"],
  Python: ["python", "python3"],
  Node: ["node", "node.js", "nodejs"],
  JavaScript: ["javascript", "js", "es6"],
  Angular: ["angular", "angular.js", "angularjs"],
  TypeScript: ["typescript", "ts"],
  MongoDB: ["mongodb", "mongo"],
  Express: ["express", "express.js", "expressjs"],
  "Next.js": ["next.js", "nextjs", "next js"],
  AWS: ["aws", "amazon web services"],
  SQL: ["sql", "mysql", "postgresql", "postgres"],
};

export const MAX_SKILLS = 30;
