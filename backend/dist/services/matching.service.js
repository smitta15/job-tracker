"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.recomputeAllMatchScores = exports.scoreJob = exports.computeSkillScore = exports.computeRoleScore = exports.findSkillsInText = void 0;
const Job_1 = __importDefault(require("../models/Job"));
const Settings_1 = __importDefault(require("../models/Settings"));
const defaults_1 = require("../constants/defaults");
const text_1 = require("../utils/text");
/**
 * Finds which user skills are present in the provided text.
 * Uses SKILL_ALIASES for variant mapping and space-padded matching.
 */
const findSkillsInText = (text, skills) => {
    if (!text || !skills || skills.length === 0)
        return [];
    const normalizedText = (0, text_1.normalize)(text);
    const matched = [];
    for (const skill of skills) {
        if (!skill || !skill.trim())
            continue;
        // Find aliases for this skill case-insensitively
        const canonicalAliasKey = Object.keys(defaults_1.SKILL_ALIASES).find((k) => k.toLowerCase() === skill.trim().toLowerCase());
        const aliases = canonicalAliasKey ? defaults_1.SKILL_ALIASES[canonicalAliasKey] : [];
        const matchSet = Array.from(new Set([skill, ...aliases]));
        let found = false;
        for (const variant of matchSet) {
            const normalizedVariant = (0, text_1.normalize)(variant).trim();
            if (normalizedVariant && normalizedText.includes(` ${normalizedVariant} `)) {
                found = true;
                break;
            }
        }
        if (found && !matched.includes(skill)) {
            matched.push(skill);
        }
    }
    return matched;
};
exports.findSkillsInText = findSkillsInText;
/**
 * Computes a role match score (0-100) based on title and description keyword presence.
 */
const computeRoleScore = (title, description, role) => {
    if (!role || !role.trim())
        return 50;
    const tokens = role
        .toLowerCase()
        .split(/\s+/)
        .map((t) => t.replace(/[^a-z0-9+#]/g, "").trim())
        .filter((t) => t.length >= 3);
    if (tokens.length === 0)
        return 50;
    const normalizedTitle = (0, text_1.normalize)(title || "");
    const normalizedDesc = (0, text_1.normalize)(description || "");
    let titleMatches = 0;
    let descMatches = 0;
    for (const token of tokens) {
        if (normalizedTitle.includes(` ${token} `)) {
            titleMatches++;
        }
        if (normalizedDesc.includes(` ${token} `)) {
            descMatches++;
        }
    }
    const titleFraction = titleMatches / tokens.length;
    const descFraction = descMatches / tokens.length;
    if (!description?.trim()) {
        return Math.round(titleFraction * 100);
    }
    if (titleFraction === 1)
        return 100;
    const score = Math.round(60 * titleFraction + 40 * descFraction);
    return Math.max(0, Math.min(100, score));
};
exports.computeRoleScore = computeRoleScore;
/**
 * Computes skill score (0-100) based on fraction of user skills found.
 */
const computeSkillScore = (matchedSkills, userSkills) => {
    if (!userSkills || userSkills.length === 0)
        return 0;
    const score = Math.round((matchedSkills.length / userSkills.length) * 100);
    return Math.max(0, Math.min(100, score));
};
exports.computeSkillScore = computeSkillScore;
/**
 * Scores a single job against the user's role and skills settings.
 */
const scoreJob = (job, settings) => {
    const role = settings?.role || defaults_1.DEFAULT_ROLE;
    const userSkills = settings?.skills || [];
    const combinedText = `${job.title || ""} ${job.description || ""}`;
    const matchedSkills = (0, exports.findSkillsInText)(combinedText, userSkills);
    const matchedSet = new Set(matchedSkills.map((s) => s.toLowerCase()));
    const missingSkills = userSkills.filter((s) => !matchedSet.has(s.toLowerCase()));
    const roleScore = (0, exports.computeRoleScore)(job.title || "", job.description || "", role);
    const skillScore = (0, exports.computeSkillScore)(matchedSkills, userSkills);
    const text = `${job.title || ""} ${job.description || ""}`;
    const yearsMatch = settings.experienceYears == null
        ? null
        : (() => {
            const matches = [...text.matchAll(/(\d{1,2})\s*\+?\s*(?:years?|yrs?)(?:\s+of\s+experience)?/gi)]
                .map((match) => Number(match[1]))
                .filter(Number.isFinite);
            if (matches.length === 0)
                return 50;
            const minimum = Math.min(...matches);
            return settings.experienceYears >= minimum ? 100 : 0;
        })();
    const educationLevel = (value) => {
        const normalized = value.toLowerCase();
        if (/\bph\.?d\b|\bdoctorate\b/.test(normalized))
            return "phd";
        if (/\bmaster(?:'s|s)?\b/.test(normalized))
            return "master";
        if (/\bbachelor(?:'s|s)?\b/.test(normalized))
            return "bachelor";
        if (/\bassociate(?:'s)?\b/.test(normalized))
            return "associate";
        if (/\bdiploma\b/.test(normalized))
            return "diploma";
        return "";
    };
    const requestedEducation = settings.education?.trim()
        ? educationLevel(settings.education)
        : "";
    const listedEducation = educationLevel(text);
    const educationMatch = requestedEducation
        ? listedEducation
            ? listedEducation === requestedEducation ? 100 : 0
            : 50
        : null;
    const employmentMatch = settings.employmentType
        ? (0, text_1.normalize)(job.employmentType || "").includes((0, text_1.normalize)(settings.employmentType).trim())
            ? 100
            : job.employmentType ? 0 : 50
        : null;
    const weights = [
        { score: roleScore, weight: 40 },
        ...(userSkills.length > 0 ? [{ score: skillScore, weight: 60 }] : []),
        ...(yearsMatch === null ? [] : [{ score: yearsMatch, weight: 10 }]),
        ...(educationMatch === null ? [] : [{ score: educationMatch, weight: 10 }]),
        ...(employmentMatch === null ? [] : [{ score: employmentMatch, weight: 10 }]),
    ];
    const totalWeight = weights.reduce((sum, item) => sum + item.weight, 0);
    const matchScore = Math.round(weights.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight);
    return {
        roleScore,
        skillScore,
        experienceScore: yearsMatch,
        educationScore: educationMatch,
        employmentScore: employmentMatch,
        matchScore,
        matchedSkills,
        missingSkills,
    };
};
exports.scoreJob = scoreJob;
/**
 * Recomputes match scores for all stored jobs in the database.
 * Uses bulkWrite for optimal performance.
 */
const recomputeAllMatchScores = async (userId) => {
    let settings = userId
        ? await Settings_1.default.findOne({ userId })
        : await Settings_1.default.findOne();
    if (!settings) {
        settings = await Settings_1.default.create({
            role: defaults_1.DEFAULT_ROLE,
            location: defaults_1.DEFAULT_LOCATION,
            skills: [...defaults_1.DEFAULT_SKILLS],
        });
    }
    const jobs = userId ? await Job_1.default.find({ userId }) : await Job_1.default.find({});
    if (jobs.length === 0)
        return 0;
    const bulkOps = jobs.map((job) => {
        const scores = (0, exports.scoreJob)(job, settings);
        return {
            updateOne: {
                filter: { _id: job._id },
                update: {
                    $set: {
                        roleScore: scores.roleScore,
                        skillScore: scores.skillScore,
                        matchScore: scores.matchScore,
                        matchedSkills: scores.matchedSkills,
                        missingSkills: scores.missingSkills,
                    },
                },
            },
        };
    });
    if (bulkOps.length > 0) {
        await Job_1.default.bulkWrite(bulkOps);
    }
    return bulkOps.length;
};
exports.recomputeAllMatchScores = recomputeAllMatchScores;
