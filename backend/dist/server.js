"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const app_1 = __importDefault(require("./app"));
const db_1 = require("./config/db");
const cron_1 = require("./cron");
const PORT = Number(process.env.PORT) || 4000;
const startServer = async () => {
    try {
        // 1. Connect to MongoDB
        await (0, db_1.connectDB)();
        // 2. Initialize Cron Job (after DB connects)
        (0, cron_1.startCron)();
        // 3. Start Express server
        app_1.default.listen(PORT, () => {
            console.log(`[Server] Job Application Tracker backend running on port ${PORT}`);
            console.log(`[Server] Health check: http://localhost:${PORT}/api/health`);
        });
    }
    catch (err) {
        console.error(`[Server] Fatal startup error: ${err.message}`);
        process.exit(1);
    }
};
startServer();
