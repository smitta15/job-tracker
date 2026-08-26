"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_SKILLS = exports.SKILL_ALIASES = exports.SKILL_SUGGESTIONS = exports.ROLE_SUGGESTIONS = exports.SEARCH_PLACEHOLDER = exports.SKILL_PLACEHOLDER = exports.LOCATION_PLACEHOLDER = exports.ROLE_PLACEHOLDER = exports.DEFAULT_SKILLS = exports.DEFAULT_LOCATION = exports.DEFAULT_ROLE = void 0;
exports.DEFAULT_ROLE = "Full Stack Developer";
exports.DEFAULT_LOCATION = "India";
exports.DEFAULT_SKILLS = ["React", "Python", "Node", "JavaScript", "Angular"];
exports.ROLE_PLACEHOLDER = "e.g. Full Stack Developer";
exports.LOCATION_PLACEHOLDER = "e.g. India";
exports.SKILL_PLACEHOLDER = "Add a skill and press Enter (e.g. TypeScript)";
exports.SEARCH_PLACEHOLDER = "Search saved jobs by title or company...";
exports.ROLE_SUGGESTIONS = [
    "Full Stack Developer",
    "Frontend Developer",
    "Backend Developer",
    "Software Engineer",
    "Data Analyst",
    "DevOps Engineer",
];
exports.SKILL_SUGGESTIONS = [
    "TypeScript", "MongoDB", "Express", "Java", "Spring Boot",
    "Django", "SQL", "AWS", "Docker", "Next.js", "Redux", "REST API",
];
// Alias table: every variant maps to its canonical display name.
// Used so "node.js", "nodejs" and "NODE" all match the skill "Node".
exports.SKILL_ALIASES = {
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
exports.MAX_SKILLS = 30;
