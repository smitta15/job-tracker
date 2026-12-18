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
const getOrCreateSettings = async (req) => {
    let settings = await Settings_1.default.findOne({ userId: req.userId });
    if (!settings) {
        settings = await Settings_1.default.create({
            role: defaults_1.DEFAULT_ROLE,
            location: defaults_1.DEFAULT_LOCATION,
            skills: [...defaults_1.DEFAULT_SKILLS],
            userId: req.userId,
        });
    }
    return settings;
};
/**
 * GET /api/skills
 * Retrieves the current list of skills.
 */
router.get("/", async (req, res, next) => {
    try {
        const settings = await getOrCreateSettings(req);
        res.json({
            success: true,
            data: {
                skills: settings.skills,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * POST /api/skills
 * Adds a new skill to the user's list.
 * Validates length, duplicates (case-insensitive), and max limit.
 * Triggers recomputeAllMatchScores before responding.
 */
router.post("/", async (req, res, next) => {
    try {
        const { skill } = req.body || {};
        if (!skill || typeof skill !== "string" || !skill.trim()) {
            return res.status(400).json({
                success: false,
                message: "Skill name cannot be empty",
            });
        }
        const trimmedSkill = skill.trim();
        if (trimmedSkill.length > 40) {
            return res.status(400).json({
                success: false,
                message: "Skill name cannot exceed 40 characters",
            });
        }
        const settings = await getOrCreateSettings(req);
        if (settings.skills.length >= defaults_1.MAX_SKILLS) {
            return res.status(400).json({
                success: false,
                message: `Maximum skill limit of ${defaults_1.MAX_SKILLS} reached`,
            });
        }
        const exists = settings.skills.some((s) => s.toLowerCase() === trimmedSkill.toLowerCase());
        if (exists) {
            return res.status(400).json({
                success: false,
                message: "Skill already added",
            });
        }
        settings.skills.push(trimmedSkill);
        await settings.save();
        // Recompute match scores for all saved jobs
        await (0, matching_service_1.recomputeAllMatchScores)(String(req.userId));
        res.json({
            success: true,
            data: {
                skills: settings.skills,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * DELETE /api/skills/:skill
 * Removes a skill case-insensitively.
 * Triggers recomputeAllMatchScores before responding.
 */
router.delete("/:skill", async (req, res, next) => {
    try {
        const rawSkill = req.params.skill;
        if (!rawSkill) {
            return res.status(400).json({
                success: false,
                message: "Skill parameter is required",
            });
        }
        const targetSkill = decodeURIComponent(rawSkill).trim().toLowerCase();
        const settings = await getOrCreateSettings(req);
        const initialLength = settings.skills.length;
        settings.skills = settings.skills.filter((s) => s.trim().toLowerCase() !== targetSkill);
        if (settings.skills.length === initialLength) {
            return res.status(404).json({
                success: false,
                message: `Skill "${decodeURIComponent(rawSkill)}" not found`,
            });
        }
        await settings.save();
        // Recompute match scores for all saved jobs
        await (0, matching_service_1.recomputeAllMatchScores)(String(req.userId));
        res.json({
            success: true,
            data: {
                skills: settings.skills,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
