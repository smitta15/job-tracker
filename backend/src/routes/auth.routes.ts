import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User";
import Settings from "../models/Settings";
import { DEFAULT_ROLE, DEFAULT_LOCATION, DEFAULT_SKILLS } from "../constants/defaults";
import { requireAuth, signSession } from "../middleware/auth";
import rateLimit from "express-rate-limit";

const router = Router();
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts. Try again later." },
});

router.post("/register", loginRateLimit, async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
      return res.status(400).json({ success: false, message: "Name must contain 2-100 characters" });
    }
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "A valid email is required" });
    }
    if (typeof password !== "string" || password.length < 10 || password.length > 128) {
      return res.status(400).json({ success: false, message: "Password must contain 10-128 characters" });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ success: false, message: "An account already exists for this email" });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash });
    try {
      await Settings.create({
        userId: user._id,
        role: DEFAULT_ROLE,
        location: DEFAULT_LOCATION,
        skills: [...DEFAULT_SKILLS],
      });
    } catch (error) {
      await User.deleteOne({ _id: user._id });
      throw error;
    }
    const token = signSession(String(user._id), user.role);
    setSessionCookie(res, token);
    res.status(201).json({ success: true, data: { user: { id: String(user._id), name: user.name, email: user.email, role: user.role } } });
  } catch (error) {
    if ((error as any)?.code === 11000) {
      return res.status(409).json({ success: false, message: "An account already exists for this email" });
    }
    next(error);
  }
});

router.post("/login", loginRateLimit, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }
    const token = signSession(String(user._id), user.role);
    setSessionCookie(res, token);
    res.json({ success: true, data: { user: { id: String(user._id), name: user.name, email: user.email, role: user.role } } });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie("job_tracker_token", cookieOptions());
  res.json({ success: true, data: { loggedOut: true } });
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ success: false, message: "Session user no longer exists" });
    res.json({ success: true, data: { id: String(user._id), name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    next(error);
  }
});

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === "true",
  sameSite: "none" as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
});
const setSessionCookie = (res: any, token: string) => res.cookie("job_tracker_token", token, cookieOptions());

export default router;
