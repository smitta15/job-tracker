import { Router, Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import Job from "../models/Job";
import { JOB_STATUSES, JobStatus } from "../constants/status";
import { escapeRegex } from "../utils/text";

const router = Router();

/**
 * GET /api/jobs/stats
 * Returns counts for all pipeline stages.
 * NOTE: Registered before /:id to avoid route collision.
 */
router.get("/stats", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stats: Record<JobStatus, number> = {
      NEW: 0,
      APPLIED: 0,
      ONLINE_ASSIGNMENT: 0,
      INTERVIEW: 0,
      HR_ROUND: 0,
      SELECTED: 0,
      REJECTED: 0,
    };

    const counts = await Job.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);

    counts.forEach((item: { _id: string; count: number }) => {
      if (item._id && item._id in stats) {
        stats[item._id as JobStatus] = item.count;
      }
    });

    res.json({
      success: true,
      data: stats,
    });
  } catch (err: any) {
    next(err);
  }
});

/**
 * GET /api/jobs
 * Lists saved jobs with search, filtering, and sorting.
 */
router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status, search, sort, skill } = req.query;
    const filter: any = {};

    if (status && typeof status === "string" && (JOB_STATUSES as readonly string[]).includes(status)) {
      filter.status = status;
    }

    if (search && typeof search === "string" && search.trim()) {
      const escaped = escapeRegex(search.trim());
      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { company: { $regex: escaped, $options: "i" } },
      ];
    }

    if (skill && typeof skill === "string" && skill.trim()) {
      const escaped = escapeRegex(skill.trim());
      filter.matchedSkills = { $regex: `^${escaped}$`, $options: "i" };
    }

    let sortOption: any = { createdAt: -1 };
    if (sort === "recommended") {
      sortOption = { matchScore: -1, postedAt: -1, createdAt: -1 };
    } else if (sort === "newest") {
      sortOption = { createdAt: -1 };
    }

    const jobs = await Job.find(filter).sort(sortOption);

    res.json({
      success: true,
      data: jobs,
    });
  } catch (err: any) {
    next(err);
  }
});

/**
 * GET /api/jobs/:id
 * Fetches a single job by its database ID.
 */
router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID format",
      });
    }

    const job = await Job.findById(id);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    res.json({
      success: true,
      data: job,
    });
  } catch (err: any) {
    next(err);
  }
});

/**
 * PATCH /api/jobs/:id/status
 * Updates the application pipeline status of a job and tracks history.
 */
router.patch("/:id/status", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID format",
      });
    }

    const { status, note } = req.body;
    if (!status || !(JOB_STATUSES as readonly string[]).includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${JOB_STATUSES.join(", ")}`,
      });
    }

    const job = await Job.findById(id);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    job.statusHistory.push({
      status: status as JobStatus,
      changedAt: new Date(),
      note: typeof note === "string" ? note : "",
    });

    if (status === "APPLIED" && !job.appliedAt) {
      job.appliedAt = new Date();
    }

    job.status = status as JobStatus;
    await job.save();

    res.json({
      success: true,
      data: job,
    });
  } catch (err: any) {
    next(err);
  }
});

/**
 * DELETE /api/jobs/:id
 * Deletes a single job posting.
 */
router.delete("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID format",
      });
    }

    const deletedJob = await Job.findByIdAndDelete(id);
    if (!deletedJob) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    res.json({
      success: true,
      data: { deleted: true },
    });
  } catch (err: any) {
    next(err);
  }
});

export default router;
