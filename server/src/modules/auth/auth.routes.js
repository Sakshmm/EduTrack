import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../../config/env.js";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { loginSchema } from "./auth.schemas.js";
import * as auth from "./auth.controller.js";

const router = Router();

// Slow down password guessing: N attempts per IP per 15 minutes.
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: env.LOGIN_RATE_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many login attempts. Please try again in 15 minutes." }
});

router.post("/login", loginLimiter, validate({ body: loginSchema }), auth.login);
router.get("/me", requireAuth, auth.me);
router.post("/logout", auth.logout);

export default router;
