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
    const matchScore = Math.round(0.4 * roleScore + 0.6 * skillScore);
    return {
        roleScore,
        skillScore,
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
const recomputeAllMatchScores = async () => {
    let settings = await Settings_1.default.findOne();
    if (!settings) {
        settings = await Settings_1.default.create({
            role: defaults_1.DEFAULT_ROLE,
            location: defaults_1.DEFAULT_LOCATION,
            skills: [...defaults_1.DEFAULT_SKILLS],
        });
    }
    const jobs = await Job_1.default.find({});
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
