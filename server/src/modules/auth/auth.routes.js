import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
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

const profileSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100).optional(),
    preferences: z.object({
        dailyFocusGoalMinutes: z.coerce.number().int().min(10, "Daily goal must be 10–720 minutes.").max(720, "Daily goal must be 10–720 minutes.")
    }).optional()
}).refine(body => body.name !== undefined || body.preferences !== undefined, "Nothing to update.");

const passwordSchema = z.object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(8, "New password must be at least 8 characters.").max(128)
}).refine(body => body.currentPassword !== body.newPassword, { message: "Choose a password you have not used just now.", path: ["newPassword"] });

router.post("/login", loginLimiter, validate({ body: loginSchema }), auth.login);
router.route("/me")
    .get(requireAuth, auth.me)
    .patch(requireAuth, validate({ body: profileSchema }), auth.updateProfile);
router.post("/me/password", requireAuth, loginLimiter, validate({ body: passwordSchema }), auth.changePassword);
router.post("/logout", auth.logout);

export default router;
