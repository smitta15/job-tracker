import { Router, Request, Response, NextFunction } from "express";
import Settings from "../models/Settings";
import { DEFAULT_ROLE, DEFAULT_LOCATION, DEFAULT_SKILLS, MAX_SKILLS } from "../constants/defaults";
import { recomputeAllMatchScores } from "../services/matching.service";

const router = Router();

const getOrCreateSettings = async (req: Request) => {
  let settings = await Settings.findOne({ userId: req.userId });
  if (!settings) {
    settings = await Settings.create({
      role: DEFAULT_ROLE,
      location: DEFAULT_LOCATION,
      skills: [...DEFAULT_SKILLS],
      userId: req.userId,
    });
  }
  return settings;
};

/**
 * GET /api/skills
 * Retrieves the current list of skills.
 */
router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await getOrCreateSettings(req);
    res.json({
      success: true,
      data: {
        skills: settings.skills,
      },
    });
  } catch (err: any) {
    next(err);
  }
});

/**
 * POST /api/skills
 * Adds a new skill to the user's list.
 * Validates length, duplicates (case-insensitive), and max limit.
 * Triggers recomputeAllMatchScores before responding.
 */
router.post("/", async (req: Request, res: Response, next: NextFunction) => {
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

    if (settings.skills.length >= MAX_SKILLS) {
      return res.status(400).json({
        success: false,
        message: `Maximum skill limit of ${MAX_SKILLS} reached`,
      });
    }

    const exists = settings.skills.some(
      (s) => s.toLowerCase() === trimmedSkill.toLowerCase()
    );

    if (exists) {
      return res.status(400).json({
        success: false,
        message: "Skill already added",
      });
    }

    settings.skills.push(trimmedSkill);
    await settings.save();

    // Recompute match scores for all saved jobs
    await recomputeAllMatchScores(String(req.userId));

    res.json({
      success: true,
      data: {
        skills: settings.skills,
      },
    });
  } catch (err: any) {
    next(err);
  }
});

/**
 * DELETE /api/skills/:skill
 * Removes a skill case-insensitively.
 * Triggers recomputeAllMatchScores before responding.
 */
router.delete("/:skill", async (req: Request, res: Response, next: NextFunction) => {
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
    settings.skills = settings.skills.filter(
      (s) => s.trim().toLowerCase() !== targetSkill
    );

    if (settings.skills.length === initialLength) {
      return res.status(404).json({
        success: false,
        message: `Skill "${decodeURIComponent(rawSkill)}" not found`,
      });
    }

    await settings.save();

    // Recompute match scores for all saved jobs
    await recomputeAllMatchScores(String(req.userId));

    res.json({
      success: true,
      data: {
        skills: settings.skills,
      },
    });
  } catch (err: any) {
    next(err);
  }
});

export default router;
