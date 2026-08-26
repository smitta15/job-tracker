"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const cron_1 = require("../cron");
const router = (0, express_1.Router)();
/**
 * POST /api/sync
 * Manually triggers a background synchronization run.
 * Returns immediately without waiting for scrape completion.
 */
router.post("/", async (req, res, next) => {
    try {
        const { role, location } = req.body || {};
        const started = await (0, cron_1.runSyncJob)({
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
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
