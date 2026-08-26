"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockJobProvider = void 0;
class MockJobProvider {
    constructor() {
        this.name = "mock";
        this.mockCompanies = [
            { name: "TechCorp Global", logo: "https://images.unsplash.com/photo-1549923746-c502d488b3ea?w=100&h=100&fit=crop" },
            { name: "Innovate AI Labs", logo: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=100&h=100&fit=crop" },
            { name: "CloudScale Systems", logo: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=100&h=100&fit=crop" },
            { name: "NexGen Software", logo: "https://images.unsplash.com/photo-1572021335469-31706a17aaef?w=100&h=100&fit=crop" },
            { name: "Alpha Fintech Solutions", logo: "https://images.unsplash.com/photo-1568992687947-868a62a9f521?w=100&h=100&fit=crop" },
            { name: "Apex Data Works", logo: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=100&h=100&fit=crop" },
            { name: "Hyperion Digital", logo: "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=100&h=100&fit=crop" },
            { name: "Quantum Pulse", logo: "https://images.unsplash.com/photo-1531482615713-2afd69097998?w=100&h=100&fit=crop" },
            { name: "BlueSky Interactive", logo: "https://images.unsplash.com/photo-1573164713988-8665fc963095?w=100&h=100&fit=crop" },
            { name: "Velocity Stream", logo: "https://images.unsplash.com/photo-1552664730-d307ca884978?w=100&h=100&fit=crop" },
        ];
        this.skillSets = [
            ["React", "Node", "TypeScript", "MongoDB", "Express", "REST API"],
            ["Python", "Django", "SQL", "Docker", "AWS", "FastAPI"],
            ["JavaScript", "React", "Angular", "HTML", "CSS", "Redux"],
            ["Full Stack", "React", "Node", "Python", "SQL", "Docker", "AWS"],
            ["Node", "Express", "TypeScript", "MongoDB", "Redis", "Microservices"],
            ["Angular", "TypeScript", "Java", "Spring Boot", "SQL", "Docker"],
            ["React", "Next.js", "TypeScript", "Tailwind CSS", "GraphQL"],
            ["Python", "Data Analyst", "SQL", "Pandas", "AWS", "Tableau"],
            ["DevOps", "Docker", "Kubernetes", "AWS", "CI/CD", "Python"],
            ["Software Engineer", "JavaScript", "TypeScript", "Node", "React", "SQL"],
        ];
    }
    async searchJobs(params) {
        const { role, location, start } = params;
        // Limit mock pagination to 3 batches (30 jobs total)
        if (start >= 30) {
            return [];
        }
        const count = 10;
        const jobs = [];
        for (let i = 0; i < count; i++) {
            const index = start + i;
            const companyInfo = this.mockCompanies[index % this.mockCompanies.length];
            const skills = this.skillSets[index % this.skillSets.length];
            const id = `mock-${role.toLowerCase().replace(/[^a-z0-9]/g, "")}-${index + 1}`;
            const titlePrefixes = ["Senior", "Lead", "Staff", "Junior", "Principal", "Associate", ""];
            const prefix = titlePrefixes[index % titlePrefixes.length];
            const jobTitle = prefix ? `${prefix} ${role}` : role;
            const postedDaysAgo = (index % 7) + 1;
            const postedDate = new Date(Date.now() - postedDaysAgo * 24 * 60 * 60 * 1000).toISOString();
            const jobUrl = `https://www.linkedin.com/jobs/view/${id}`;
            jobs.push({
                id,
                title: jobTitle,
                company: `${companyInfo.name} ${index >= 10 ? `Branch ${Math.floor(index / 10)}` : ""}`.trim(),
                companyLogo: companyInfo.logo,
                location: location || "India",
                description: `We are looking for an experienced ${jobTitle} to join our team in ${location}.
Key Responsibilities:
- Build, optimize, and maintain scalable applications.
- Collaborate with cross-functional engineering and product teams.
- Write clean, maintainable, and well-tested code.
- Implement responsive user interfaces and robust backend services.

Required Skills & Qualifications:
${skills.map((s) => `- Proficiency in ${s}`).join("\n")}
- Strong problem-solving abilities and communication skills.
- Experience with agile software development lifecycle.`,
                jobUrl,
                externalApplicationUrl: jobUrl,
                postedAt: postedDate,
            });
        }
        return jobs;
    }
    async enrichJob(job) {
        // Mock jobs are already enriched with descriptions
        return job;
    }
}
exports.MockJobProvider = MockJobProvider;
