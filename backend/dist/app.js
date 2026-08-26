"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const jobs_routes_1 = __importDefault(require("./routes/jobs.routes"));
const settings_routes_1 = __importDefault(require("./routes/settings.routes"));
const skills_routes_1 = __importDefault(require("./routes/skills.routes"));
const sync_routes_1 = __importDefault(require("./routes/sync.routes"));
const errorHandler_1 = require("./middleware/errorHandler");
const jobFetcher_service_1 = require("./services/jobFetcher.service");
const app = (0, express_1.default)();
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
app.use(express_1.default.json());
// 3. Health check endpoint
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        data: {
            status: "ok",
            provider: jobFetcher_service_1.jobFetcherService.getProviderName(),
        },
    });
});
// 4. Application Routes
app.use("/api/jobs", jobs_routes_1.default);
app.use("/api/settings", settings_routes_1.default);
app.use("/api/skills", skills_routes_1.default);
app.use("/api/sync", sync_routes_1.default);
// 5. 404 Handler
app.use(errorHandler_1.notFoundHandler);
// 6. Global Error Handler (Registered last)
app.use(errorHandler_1.errorHandler);
exports.default = app;
