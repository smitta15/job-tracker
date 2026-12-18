import { Router, Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import Job from "../models/Job";
import { JOB_STATUSES, JobStatus } from "../constants/status";
import { escapeRegex } from "../utils/text";
import { effectiveJobDateExpr, getTimeframeCutoff, isJobTimeframe, JOB_TIMEFRAMES } from "../utils/jobTimeframe";
import multer from "multer";
import path from "path";
import fs from "fs";

const router = Router();
const uploadsDir = path.resolve(process.env.UPLOADS_DIR || path.join(process.cwd(), "uploads"));
fs.mkdirSync(uploadsDir, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadsDir,
    filename: (_req, file, callback) => {
      callback(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname).slice(0, 10)}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const allowed = ["application/pdf", "image/png", "image/jpeg", "text/plain",
      "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    callback(null, allowed.includes(file.mimetype));
  },
});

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
      { $match: { userId: new mongoose.Types.ObjectId(req.userId), isActive: { $ne: false } } },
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
 * GET /api/jobs/timeframes
 * Returns active job counts grouped by posting recency (today, 3d, 7d, 14d, 30d, all).
 */
router.get("/timeframes", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const now = new Date();
    const cutoffs = Object.fromEntries(
      JOB_TIMEFRAMES.map((timeframe) => [timeframe, getTimeframeCutoff(timeframe, now)])
    ) as Record<(typeof JOB_TIMEFRAMES)[number], Date>;

    const [summary] = await Job.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(req.userId), isActive: { $ne: false } } },
      { $project: { effectiveDate: effectiveJobDateExpr } },
      {
        $group: {
          _id: null,
          today: { $sum: { $cond: [{ $gte: ["$effectiveDate", cutoffs.today] }, 1, 0] } },
          "3d": { $sum: { $cond: [{ $gte: ["$effectiveDate", cutoffs["3d"]] }, 1, 0] } },
          "7d": { $sum: { $cond: [{ $gte: ["$effectiveDate", cutoffs["7d"]] }, 1, 0] } },
          "14d": { $sum: { $cond: [{ $gte: ["$effectiveDate", cutoffs["14d"]] }, 1, 0] } },
          "30d": { $sum: { $cond: [{ $gte: ["$effectiveDate", cutoffs["30d"]] }, 1, 0] } },
          all: { $sum: 1 },
        },
      },
    ]);

    res.json({
      success: true,
      data: {
        today: summary?.today || 0,
        "3d": summary?.["3d"] || 0,
        "7d": summary?.["7d"] || 0,
        "14d": summary?.["14d"] || 0,
        "30d": summary?.["30d"] || 0,
        all: summary?.all || 0,
      },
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
    const { status, search, sort, skill, location, employmentType, remote, seniority, salaryMin, saved, timeframe } = req.query;
    const filter: any = { userId: req.userId, isActive: { $ne: false } };

    if (status && typeof status === "string" && (JOB_STATUSES as readonly string[]).includes(status)) {
      filter.status = status;
    }

    if (search && typeof search === "string" && search.trim()) {
      const escaped = escapeRegex(search.trim());
      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { company: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
      ];
    }
    if (saved === "true") filter.isSaved = true;

    if (skill && typeof skill === "string" && skill.trim()) {
      const escaped = escapeRegex(skill.trim());
      filter.matchedSkills = { $regex: `^${escaped}$`, $options: "i" };
    }

    if (location && typeof location === "string" && location.trim()) {
      filter.location = { $regex: escapeRegex(location.trim()), $options: "i" };
    }
    if (employmentType && typeof employmentType === "string") {
      filter.employmentType = employmentType;
    }
    if (remote === "true") filter.remote = true;
    if (seniority && typeof seniority === "string") {
      filter.seniority = seniority;
    }
    if (salaryMin && Number.isFinite(Number(salaryMin))) {
      filter.$and = [
        ...(filter.$and || []),
        { $or: [{ salaryMax: { $gte: Number(salaryMin) } }, { salaryMin: { $gte: Number(salaryMin) } }] },
      ];
    }
    if (isJobTimeframe(timeframe)) {
      const cutoff = getTimeframeCutoff(timeframe);
      filter.$and = [
        ...(filter.$and || []),
        { $expr: { $gte: [effectiveJobDateExpr, cutoff] } },
      ];
    }

    let sortOption: any = { createdAt: -1 };
    if (sort === "recommended") {
      sortOption = { matchScore: -1, postedAt: -1, createdAt: -1 };
    } else if (sort === "newest") {
      sortOption = { postedAt: -1, createdAt: -1 };
    }

    const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));
    const skip = (page - 1) * limit;
    const [jobs, total] = await Promise.all([
      Job.find(filter).sort(sortOption).skip(skip).limit(limit),
      Job.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: jobs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err: any) {
    next(err);
  }
});

router.patch("/:id/saved", async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid job ID format" });
    }
    if (typeof req.body?.saved !== "boolean") {
      return res.status(400).json({ success: false, message: "saved must be a boolean" });
    }
    const job = await Job.findOne({ _id: req.params.id, userId: req.userId });
    if (!job) return res.status(404).json({ success: false, message: "Job not found" });
    job.isSaved = req.body.saved;
    job.savedAt = req.body.saved ? (job.savedAt || new Date()) : null;
    await job.save();
    res.json({ success: true, data: job });
  } catch (error) {
    next(error);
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

    const job = await Job.findOne({ _id: id, userId: req.userId });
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

    const { status, note } = req.body || {};
    if (!status || !(JOB_STATUSES as readonly string[]).includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${JOB_STATUSES.join(", ")}`,
      });
    }

    const job = await Job.findOne({ _id: id, userId: req.userId });
    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    const stageIndex: Record<JobStatus, number> = {
      NEW: 0, APPLIED: 1, ONLINE_ASSIGNMENT: 2, INTERVIEW: 3, HR_ROUND: 4, SELECTED: 5, REJECTED: 5,
    };
    const previousIndex = stageIndex[job.status];
    const nextIndex = stageIndex[status as JobStatus];
    if (nextIndex < previousIndex && !["NEW", "REJECTED", "SELECTED"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Application status cannot move backward to an earlier hiring stage",
      });
    }

    if (typeof note !== "undefined" && (typeof note !== "string" || note.length > 2000)) {
      return res.status(400).json({
        success: false,
        message: "Status note must be a string of 2,000 characters or fewer",
      });
    }

    if (status !== job.status) {
      job.statusHistory.push({
        status: status as JobStatus,
        changedAt: new Date(),
        note: typeof note === "string" ? note.trim() : "",
      });
    }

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
 * PATCH /api/jobs/:id
 * Updates application notes and the date the application was submitted.
 */
router.patch("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid job ID format" });
    }

    const {
      notes,
      appliedAt,
      deadline,
      followUpAt,
      contactName,
      contactEmail,
      interviewAt,
      resumeName,
      resumeUrl,
      coverLetterName,
      coverLetterUrl,
    } = req.body || {};
    if (notes !== undefined && (typeof notes !== "string" || notes.length > 5000)) {
      return res.status(400).json({
        success: false,
        message: "Notes must be a string of 5,000 characters or fewer",
      });
    }
    if (appliedAt !== undefined && appliedAt !== null && !isValidApplicationDate(appliedAt)) {
      return res.status(400).json({
        success: false,
        message: "Application date must be a valid ISO date or null",
      });
    }
    for (const [fieldName, fieldValue] of Object.entries({ deadline, followUpAt, interviewAt })) {
      if (fieldValue !== undefined && fieldValue !== null && !isValidApplicationDate(fieldValue)) {
        return res.status(400).json({
          success: false,
          message: `${fieldName} must be a valid ISO date or null`,
        });
      }
    }
    if (contactEmail !== undefined && contactEmail !== "" &&
      (typeof contactEmail !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))) {
      return res.status(400).json({ success: false, message: "Contact email is invalid" });
    }
    for (const [fieldName, fieldValue, maximum] of [
      ["contactName", contactName, 120],
      ["resumeName", resumeName, 120],
      ["coverLetterName", coverLetterName, 120],
      ["resumeUrl", resumeUrl, 2048],
      ["coverLetterUrl", coverLetterUrl, 2048],
    ] as const) {
      if (fieldValue !== undefined && (typeof fieldValue !== "string" || fieldValue.length > maximum)) {
        return res.status(400).json({
          success: false,
          message: `${fieldName} must be a string of ${maximum} characters or fewer`,
        });
      }
    }
    for (const [fieldName, fieldValue] of [["resumeUrl", resumeUrl], ["coverLetterUrl", coverLetterUrl]] as const) {
      if (fieldValue && !isValidDocumentUrl(fieldValue, id)) {
        return res.status(400).json({ success: false, message: `${fieldName} must be an HTTP(S) URL` });
      }
    }
    if (
      notes === undefined &&
      appliedAt === undefined &&
      deadline === undefined &&
      followUpAt === undefined &&
      contactName === undefined &&
      contactEmail === undefined &&
      interviewAt === undefined &&
      resumeName === undefined &&
      resumeUrl === undefined &&
      coverLetterName === undefined &&
      coverLetterUrl === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide notes and/or an application date to update",
      });
    }

    const job = await Job.findOne({ _id: id, userId: req.userId });
    if (!job) {
      return res.status(404).json({ success: false, message: "Job not found" });
    }
    if (notes !== undefined) job.notes = notes.trim();
    if (appliedAt !== undefined) job.appliedAt = appliedAt === null ? null : new Date(appliedAt);
    if (deadline !== undefined) job.deadline = deadline === null ? null : new Date(deadline);
    if (followUpAt !== undefined) job.followUpAt = followUpAt === null ? null : new Date(followUpAt);
    if (interviewAt !== undefined) job.interviewAt = interviewAt === null ? null : new Date(interviewAt);
    if (contactName !== undefined) job.contactName = contactName;
    if (contactEmail !== undefined) job.contactEmail = contactEmail;
    if (resumeName !== undefined) job.resumeName = resumeName;
    if (resumeUrl !== undefined) job.resumeUrl = resumeUrl;
    if (coverLetterName !== undefined) job.coverLetterName = coverLetterName;
    if (coverLetterUrl !== undefined) job.coverLetterUrl = coverLetterUrl;
    await job.save();

    res.json({ success: true, data: job });
  } catch (err: any) {
    next(err);
  }
});

router.post("/:id/documents", upload.single("file"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      if (req.file) await removeUploadedFile(req.file.path);
      return res.status(400).json({ success: false, message: "Invalid job ID format" });
    }
    const job = await Job.findOne({ _id: req.params.id, userId: req.userId });
    if (!job) {
      if (req.file) await removeUploadedFile(req.file.path);
      return res.status(404).json({ success: false, message: "Job not found" });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: "A PDF, image, text or Word document is required" });
    }
    if (!isValidUploadedFile(req.file.path, req.file.mimetype)) {
      await removeUploadedFile(req.file.path);
      return res.status(400).json({ success: false, message: "Uploaded file content does not match an allowed file type" });
    }
    if (typeof req.body.name === "string" && req.body.name.trim().length > 120) {
      await removeUploadedFile(req.file.path);
      return res.status(400).json({ success: false, message: "Document name must be 120 characters or fewer" });
    }
    const documentId = new mongoose.Types.ObjectId();
    job.documents.push({
      _id: documentId,
      name: req.body.name?.trim() || req.file.originalname,
      url: req.file.filename,
      uploadedAt: new Date(),
    } as any);
    await job.save();
    res.status(201).json({
      success: true,
      data: {
        id: String(documentId),
        name: req.body.name?.trim() || req.file.originalname,
        downloadUrl: `/api/jobs/${job._id}/documents/${documentId}`,
      },
    });
  } catch (err: any) {
    next(err);
  }
});

router.get("/:id/documents/:documentId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id) || !mongoose.Types.ObjectId.isValid(req.params.documentId)) {
      return res.status(400).json({ success: false, message: "Invalid document ID format" });
    }
    const job = await Job.findOne({ _id: req.params.id, userId: req.userId });
    const document = job?.documents.find((item: any) => String(item._id) === req.params.documentId);
    if (!document) return res.status(404).json({ success: false, message: "Document not found" });
    const absolutePath = path.join(uploadsDir, path.basename(String(document.url)));
    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ success: false, message: "Stored document is missing" });
    }
    res.download(absolutePath, document.name);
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

    const deletedJob = await Job.findOneAndDelete({ _id: id, userId: req.userId });
    if (!deletedJob) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }
    await Promise.all(
      deletedJob.documents.map((document: any) =>
        fs.promises.unlink(path.join(uploadsDir, path.basename(String(document.url)))).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== "ENOENT") throw error;
        })
      )
    );

    res.json({
      success: true,
      data: { deleted: true },
    });
  } catch (err: any) {
    next(err);
  }
});

export default router;

const isValidApplicationDate = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/.test(value)) {
    return false;
  }
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value.slice(0, 10);
};

const isValidDocumentUrl = (value: string, jobId: string): boolean => {
  if (new RegExp(`^/api/jobs/${jobId}/documents/[a-f\\d]{24}$`, "i").test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

const isValidUploadedFile = (filePath: string, mimeType: string): boolean => {
  const buffer = Buffer.alloc(8);
  const descriptor = fs.openSync(filePath, "r");
  try {
    fs.readSync(descriptor, buffer, 0, buffer.length, 0);
  } finally {
    fs.closeSync(descriptor);
  }
  if (mimeType === "application/pdf") return buffer.subarray(0, 4).toString() === "%PDF";
  if (mimeType === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === "image/jpeg") return buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  if (mimeType === "text/plain") return !buffer.subarray(0, 8).includes(0);
  if (mimeType === "application/msword") {
    return buffer.equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  }
  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
  }
  return false;
};

const removeUploadedFile = async (filePath: string): Promise<void> => {
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
};
