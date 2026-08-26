import { Router, Request, Response, NextFunction } from "express";
import { runSyncJob } from "../cron";

const router = Router();

/**
 * POST /api/sync
 * Manually triggers a background synchronization run.
 * Returns immediately without waiting for scrape completion.
 */
router.post("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { role, location } = req.body || {};

    const started = await runSyncJob({
      role: typeof role === "string" ? role.trim() : undefined,
      location: typeof location === "string" ? location.trim() : undefined,
    });

    res.json({
      success: true,
      data: {
        started,
        role: role ? String(role).trim() : undefined,
        location: location ? String(location).trim() : undefined,
      },
    });
  } catch (err: any) {
    next(err);
  }
});

export default router;
