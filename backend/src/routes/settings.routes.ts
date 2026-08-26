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
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({
        role: DEFAULT_ROLE,
        location: DEFAULT_LOCATION,
        skills: [...DEFAULT_SKILLS],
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
    const { role, location, skills } = req.body;

    if (!role || typeof role !== "string" || !role.trim()) {
      return res.status(400).json({
        success: false,
        message: "Job role is required and cannot be empty",
      });
    }

    if (!location || typeof location !== "string" || !location.trim()) {
      return res.status(400).json({
        success: false,
        message: "Location is required and cannot be empty",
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

    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings({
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

    await settings.save();

    // Recompute match scores for all saved jobs after role/skills change
    await recomputeAllMatchScores();

    res.json({
      success: true,
      data: settings,
    });
  } catch (err: any) {
    next(err);
  }
});

export default router;
