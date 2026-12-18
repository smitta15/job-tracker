"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const helmet_1 = __importDefault(require("helmet"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const jobs_routes_1 = __importDefault(require("./routes/jobs.routes"));
const settings_routes_1 = __importDefault(require("./routes/settings.routes"));
const skills_routes_1 = __importDefault(require("./routes/skills.routes"));
const sync_routes_1 = __importDefault(require("./routes/sync.routes"));
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const resumes_routes_1 = __importDefault(require("./routes/resumes.routes"));
const auth_1 = require("./middleware/auth");
const errorHandler_1 = require("./middleware/errorHandler");
const jobFetcher_service_1 = require("./services/jobFetcher.service");
const app = (0, express_1.default)();
app.disable("x-powered-by");
const trustedProxyHops = Number(process.env.TRUST_PROXY_HOPS);
if (process.env.TRUST_PROXY_HOPS && (!Number.isInteger(trustedProxyHops) || trustedProxyHops < 0)) {
    throw new Error("TRUST_PROXY_HOPS must be a non-negative integer");
}
app.set("trust proxy", process.env.TRUST_PROXY_HOPS ? trustedProxyHops : false);
app.use((0, helmet_1.default)({
    crossOriginResourcePolicy: { policy: "cross-origin" },
}));
app.use((0, cookie_parser_1.default)());
app.use(express_1.default.json({ limit: "1mb" }));
app.use((0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: "draft-7",
    legacyHeaders: false,
}));
// 1. CORS Configuration (Registered first)
const allowedOrigins = [
    process.env.CLIENT_ORIGIN || "http://localhost:5173",
    "http://127.0.0.1:5173",
];
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        // allow REST tools / server-to-server calls with no Origin header
        if (!origin || allowedOrigins.includes(origin))
            return callback(null, true);
        return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
}));
// 2. Request body parser
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        data: {
            status: "ok",
            provider: jobFetcher_service_1.jobFetcherService.getProviderName(),
        },
    });
});
app.get("/api/live", (_req, res) => {
    res.json({ success: true, data: { status: "live" } });
});
app.get("/api/ready", async (_req, res) => {
    const mongoose = await Promise.resolve().then(() => __importStar(require("mongoose")));
    const ready = mongoose.default.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({
        success: ready,
        data: { status: ready ? "ready" : "not-ready", mongoConnected: ready },
    });
});
app.use("/api/auth", auth_routes_1.default);
app.use("/api/jobs", auth_1.requireAuth, jobs_routes_1.default);
app.use("/api/settings", auth_1.requireAuth, settings_routes_1.default);
app.use("/api/skills", auth_1.requireAuth, skills_routes_1.default);
app.use("/api/sync", auth_1.requireAuth, sync_routes_1.default);
app.use("/api/resumes", auth_1.requireAuth, resumes_routes_1.default);
// 5. 404 Handler
app.use(errorHandler_1.notFoundHandler);
// 6. Global Error Handler (Registered last)
app.use(errorHandler_1.errorHandler);
exports.default = app;
