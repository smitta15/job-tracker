import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import jobsRouter from "./routes/jobs.routes";
import settingsRouter from "./routes/settings.routes";
import skillsRouter from "./routes/skills.routes";
import syncRouter from "./routes/sync.routes";
import authRouter from "./routes/auth.routes";
import resumesRouter from "./routes/resumes.routes";
import { requireAuth } from "./middleware/auth";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { jobFetcherService } from "./services/jobFetcher.service";

const app = express();
app.disable("x-powered-by");
const trustedProxyHops = Number(process.env.TRUST_PROXY_HOPS);
if (process.env.TRUST_PROXY_HOPS && (!Number.isInteger(trustedProxyHops) || trustedProxyHops < 0)) {
  throw new Error("TRUST_PROXY_HOPS must be a non-negative integer");
}
app.set("trust proxy", process.env.TRUST_PROXY_HOPS ? trustedProxyHops : false);
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({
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

app.use(
  cors({
    origin: (origin, callback) => {
      // allow REST tools / server-to-server calls with no Origin header
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// 2. Request body parser
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    data: {
      status: "ok",
      provider: jobFetcherService.getProviderName(),
    },
  });
});

app.get("/api/live", (_req, res) => {
  res.json({ success: true, data: { status: "live" } });
});

app.get("/api/ready", async (_req, res) => {
  const mongoose = await import("mongoose");
  const ready = mongoose.default.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({
    success: ready,
    data: { status: ready ? "ready" : "not-ready", mongoConnected: ready },
  });
});

app.use("/api/auth", authRouter);
app.use("/api/jobs", requireAuth, jobsRouter);
app.use("/api/settings", requireAuth, settingsRouter);
app.use("/api/skills", requireAuth, skillsRouter);
app.use("/api/sync", requireAuth, syncRouter);
app.use("/api/resumes", requireAuth, resumesRouter);

// 5. 404 Handler
app.use(notFoundHandler);

// 6. Global Error Handler (Registered last)
app.use(errorHandler);

export default app;
