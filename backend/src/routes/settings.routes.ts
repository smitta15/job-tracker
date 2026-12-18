import { Router, Request, Response, NextFunction } from "express";
import Settings from "../models/Settings";
import { DEFAULT_ROLE, DEFAULT_LOCATION, DEFAULT_SKILLS, MAX_SKILLS } from "../constants/defaults";
import { recomputeAllMatchScores } from "../services/matching.service";

const router = Router();

/**
 * GET /api/settings
 * Retrieves user settings, seeding with defaults if collection is empty.
 */
router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    let settings = await Settings.findOne({ userId: req.userId });
    if (!settings) {
      settings = await Settings.create({
        role: DEFAULT_ROLE,
        location: DEFAULT_LOCATION,
        skills: [...DEFAULT_SKILLS],
        userId: req.userId,
      });
    }

    res.json({
      success: true,
      data: settings,
    });
  } catch (err: any) {
    next(err);
  }
});

/**
 * POST /api/settings
 * Updates tracked role, location, and optional skills.
 * Triggers recomputeAllMatchScores before responding.
 */
router.post("/", async (req: Request, res: Response, next: NextFunction) => {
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

    if (
      experienceYears !== undefined &&
      experienceYears !== null &&
      (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 60)
    ) {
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

    let cleanedSkills: string[] | undefined = undefined;
    if (skills !== undefined) {
      if (!Array.isArray(skills)) {
        return res.status(400).json({
          success: false,
          message: "Skills must be an array of strings",
        });
      }

      const dedupeMap = new Map<string, string>();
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
      if (uniqueSkills.length > MAX_SKILLS) {
        return res.status(400).json({
          success: false,
          message: `Maximum of ${MAX_SKILLS} skills allowed`,
        });
      }

      cleanedSkills = uniqueSkills;
    }

    let settings = await Settings.findOne({ userId: req.userId });
    if (!settings) {
      settings = new Settings({
        userId: req.userId,
        role: role.trim(),
        location: location.trim(),
        skills: cleanedSkills !== undefined ? cleanedSkills : [...DEFAULT_SKILLS],
      });
    } else {
      settings.role = role.trim();
      settings.location = location.trim();
      if (cleanedSkills !== undefined) {
        settings.skills = cleanedSkills;
      }
    }
    if (experienceYears !== undefined) settings.experienceYears = experienceYears;
    if (education !== undefined) settings.education = education.trim();
    if (employmentType !== undefined) settings.employmentType = employmentType;

    await settings.save();

    // Recompute match scores for all saved jobs after role/skills change
    await recomputeAllMatchScores(String(req.userId));

    res.json({
      success: true,
      data: settings,
    });
  } catch (err: any) {
    next(err);
  }
});

export default router;
