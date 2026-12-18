"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const cron_1 = require("../cron");
const SyncRun_1 = __importDefault(require("../models/SyncRun"));
const router = (0, express_1.Router)();
router.get("/history", async (req, res, next) => {
    try {
        const runs = await SyncRun_1.default.find({ userId: req.userId })
            .sort({ startedAt: -1 })
            .limit(20)
            .select("startedAt completedAt provider success listingsFound listingsProcessed error");
        res.json({ success: true, data: runs });
    }
    catch (error) {
        next(error);
    }
});
/**
 * POST /api/sync
 * Manually runs synchronization and reports provider errors to the caller.
 */
router.post("/", async (req, res, next) => {
    try {
        const { role, location } = req.body || {};
        if (role !== undefined && (typeof role !== "string" || role.trim().length > 120)) {
            return res.status(400).json({
                success: false,
                message: "Role must be a string of 120 characters or fewer",
            });
        }
        if (location !== undefined && (typeof location !== "string" || location.trim().length > 120)) {
            return res.status(400).json({
                success: false,
                message: "Location must be a string of 120 characters or fewer",
            });
        }
        const result = await (0, cron_1.runSyncJob)({
            role: typeof role === "string" ? role.trim() : undefined,
            location: typeof location === "string" ? location.trim() : undefined,
            userId: req.userId,
        });
        if (!result) {
            return res.status(409).json({
                success: false,
                message: "A job synchronization is already running",
            });
        }
        res.json({
            success: true,
            data: {
                started: true,
                completed: true,
                processed: result.processed,
                providersUpdated: result.providersUpdated,
                providersSkipped: result.providersSkipped,
                role: role === undefined ? undefined : String(role).trim() || "All roles",
                location: location ? String(location).trim() : undefined,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
