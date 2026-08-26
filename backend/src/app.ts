import express from "express";
import cors from "cors";
import jobsRouter from "./routes/jobs.routes";
import settingsRouter from "./routes/settings.routes";
import skillsRouter from "./routes/skills.routes";
import syncRouter from "./routes/sync.routes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { jobFetcherService } from "./services/jobFetcher.service";

const app = express();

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
app.use(express.json());

// 3. Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    data: {
      status: "ok",
      provider: jobFetcherService.getProviderName(),
    },
  });
});

// 4. Application Routes
app.use("/api/jobs", jobsRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/skills", skillsRouter);
app.use("/api/sync", syncRouter);

// 5. 404 Handler
app.use(notFoundHandler);

// 6. Global Error Handler (Registered last)
app.use(errorHandler);

export default app;
