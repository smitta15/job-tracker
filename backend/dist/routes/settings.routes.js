"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const Settings_1 = __importDefault(require("../models/Settings"));
const defaults_1 = require("../constants/defaults");
const matching_service_1 = require("../services/matching.service");
const router = (0, express_1.Router)();
/**
 * GET /api/settings
 * Retrieves user settings, seeding with defaults if collection is empty.
 */
router.get("/", async (req, res, next) => {
    try {
        let settings = await Settings_1.default.findOne({ userId: req.userId });
        if (!settings) {
            settings = await Settings_1.default.create({
                role: defaults_1.DEFAULT_ROLE,
                location: defaults_1.DEFAULT_LOCATION,
                skills: [...defaults_1.DEFAULT_SKILLS],
                userId: req.userId,
            });
        }
        res.json({
            success: true,
            data: settings,
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * POST /api/settings
 * Updates tracked role, location, and optional skills.
 * Triggers recomputeAllMatchScores before responding.
 */
router.post("/", async (req, res, next) => {
    try {
        const { role, location, skills, experienceYears, education, employmentType } = req.body || {};
        if (!role || typeof role !== "string" || !role.trim()) {
            return res.status(400).json({
                success: false,
                message: "Job role is required and cannot be empty",
            });
        }
        if (role.trim().length > 120) {
            return res.status(400).json({
                success: false,
                message: "Job role cannot exceed 120 characters",
            });
        }
        if (!location || typeof location !== "string" || !location.trim()) {
            return res.status(400).json({
                success: false,
                message: "Location is required and cannot be empty",
            });
        }
        if (location.trim().length > 120) {
            return res.status(400).json({
                success: false,
                message: "Location cannot exceed 120 characters",
            });
        }
        if (experienceYears !== undefined &&
            experienceYears !== null &&
            (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 60)) {
            return res.status(400).json({
                success: false,
                message: "Experience must be a whole number between 0 and 60",
            });
        }
        if (education !== undefined && (typeof education !== "string" || education.length > 120)) {
            return res.status(400).json({
                success: false,
                message: "Education must be a string of 120 characters or fewer",
            });
        }
        const allowedEmploymentTypes = ["", "full_time", "part_time", "contract", "internship"];
        if (employmentType !== undefined && !allowedEmploymentTypes.includes(employmentType)) {
            return res.status(400).json({
                success: false,
                message: `Employment type must be one of: ${allowedEmploymentTypes.slice(1).join(", ")}`,
            });
        }
        let cleanedSkills = undefined;
        if (skills !== undefined) {
            if (!Array.isArray(skills)) {
                return res.status(400).json({
                    success: false,
                    message: "Skills must be an array of strings",
                });
            }
            const dedupeMap = new Map();
            for (const item of skills) {
                if (typeof item !== "string" || !item.trim()) {
                    return res.status(400).json({
                        success: false,
                        message: "All skills must be non-empty strings",
                    });
                }
                const trimmed = item.trim();
                const lower = trimmed.toLowerCase();
                if (!dedupeMap.has(lower)) {
                    dedupeMap.set(lower, trimmed);
                }
            }
            const uniqueSkills = Array.from(dedupeMap.values());
            if (uniqueSkills.length > defaults_1.MAX_SKILLS) {
                return res.status(400).json({
                    success: false,
                    message: `Maximum of ${defaults_1.MAX_SKILLS} skills allowed`,
                });
            }
            cleanedSkills = uniqueSkills;
        }
        let settings = await Settings_1.default.findOne({ userId: req.userId });
        if (!settings) {
            settings = new Settings_1.default({
                userId: req.userId,
                role: role.trim(),
                location: location.trim(),
                skills: cleanedSkills !== undefined ? cleanedSkills : [...defaults_1.DEFAULT_SKILLS],
            });
        }
        else {
            settings.role = role.trim();
            settings.location = location.trim();
            if (cleanedSkills !== undefined) {
                settings.skills = cleanedSkills;
            }
        }
        if (experienceYears !== undefined)
            settings.experienceYears = experienceYears;
        if (education !== undefined)
            settings.education = education.trim();
        if (employmentType !== undefined)
            settings.employmentType = employmentType;
        await settings.save();
        // Recompute match scores for all saved jobs after role/skills change
        await (0, matching_service_1.recomputeAllMatchScores)(String(req.userId));
        res.json({
            success: true,
            data: settings,
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
