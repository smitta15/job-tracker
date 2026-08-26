"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const mongoose_1 = __importDefault(require("mongoose"));
const Job_1 = __importDefault(require("../models/Job"));
const status_1 = require("../constants/status");
const text_1 = require("../utils/text");
const router = (0, express_1.Router)();
/**
 * GET /api/jobs/stats
 * Returns counts for all pipeline stages.
 * NOTE: Registered before /:id to avoid route collision.
 */
router.get("/stats", async (req, res, next) => {
    try {
        const stats = {
            NEW: 0,
            APPLIED: 0,
            ONLINE_ASSIGNMENT: 0,
            INTERVIEW: 0,
            HR_ROUND: 0,
            SELECTED: 0,
            REJECTED: 0,
        };
        const counts = await Job_1.default.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                },
            },
        ]);
        counts.forEach((item) => {
            if (item._id && item._id in stats) {
                stats[item._id] = item.count;
            }
        });
        res.json({
            success: true,
            data: stats,
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /api/jobs
 * Lists saved jobs with search, filtering, and sorting.
 */
router.get("/", async (req, res, next) => {
    try {
        const { status, search, sort, skill } = req.query;
        const filter = {};
        if (status && typeof status === "string" && status_1.JOB_STATUSES.includes(status)) {
            filter.status = status;
        }
        if (search && typeof search === "string" && search.trim()) {
            const escaped = (0, text_1.escapeRegex)(search.trim());
            filter.$or = [
                { title: { $regex: escaped, $options: "i" } },
                { company: { $regex: escaped, $options: "i" } },
            ];
        }
        if (skill && typeof skill === "string" && skill.trim()) {
            const escaped = (0, text_1.escapeRegex)(skill.trim());
            filter.matchedSkills = { $regex: `^${escaped}$`, $options: "i" };
        }
        let sortOption = { createdAt: -1 };
        if (sort === "recommended") {
            sortOption = { matchScore: -1, postedAt: -1, createdAt: -1 };
        }
        else if (sort === "newest") {
            sortOption = { createdAt: -1 };
        }
        const jobs = await Job_1.default.find(filter).sort(sortOption);
        res.json({
            success: true,
            data: jobs,
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /api/jobs/:id
 * Fetches a single job by its database ID.
 */
router.get("/:id", async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid job ID format",
            });
        }
        const job = await Job_1.default.findById(id);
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
    }
    catch (err) {
        next(err);
    }
});
/**
 * PATCH /api/jobs/:id/status
 * Updates the application pipeline status of a job and tracks history.
 */
router.patch("/:id/status", async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid job ID format",
            });
        }
        const { status, note } = req.body;
        if (!status || !status_1.JOB_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Must be one of: ${status_1.JOB_STATUSES.join(", ")}`,
            });
        }
        const job = await Job_1.default.findById(id);
        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found",
            });
        }
        job.statusHistory.push({
            status: status,
            changedAt: new Date(),
            note: typeof note === "string" ? note : "",
        });
        if (status === "APPLIED" && !job.appliedAt) {
            job.appliedAt = new Date();
        }
        job.status = status;
        await job.save();
        res.json({
            success: true,
            data: job,
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * DELETE /api/jobs/:id
 * Deletes a single job posting.
 */
router.delete("/:id", async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid job ID format",
            });
        }
        const deletedJob = await Job_1.default.findByIdAndDelete(id);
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
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
