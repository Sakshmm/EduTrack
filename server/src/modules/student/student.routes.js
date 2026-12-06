import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as student from "./student.controller.js";
import { myAttendance } from "../attendance/attendance.controller.js";
import { learningAnalytics, productivityCalendar } from "./analytics.controller.js";

const router = Router();

const studyPlanSchema = z.object({
    availableHours: z.coerce.number()
        .gt(0, "Available hours must be between 1 and 16.")
        .max(16, "Available hours must be between 1 and 16.")
        .default(3)
});

// Accepts { durationMinutes } (current dashboard) or { duration } (older clients).
const focusSessionSchema = z.object({
    durationMinutes: z.coerce.number().optional(),
    duration: z.coerce.number().optional()
})
    .transform(body => ({ duration: body.durationMinutes ?? body.duration }))
    .pipe(z.object({
        duration: z.number({ error: "Duration must be between 1 and 600 minutes." })
            .min(1, "Duration must be between 1 and 600 minutes.")
            .max(600, "Duration must be between 1 and 600 minutes.")
    }));

router.use(requireAuth, requireRole("student"));

router.get("/deadline-risks", student.deadlineRisks);
router.post("/study-plan", validate({ body: studyPlanSchema }), student.studyPlan);
router.post("/focus-sessions", validate({ body: focusSessionSchema }), student.saveFocusSession);
router.get("/productivity", student.productivity);
router.get("/attendance", myAttendance);
router.get("/analytics", validate({ query: z.object({ range: z.enum(["week", "month"]).default("week") }) }), learningAnalytics);
router.get("/calendar", validate({ query: z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be YYYY-MM.").optional() }) }), productivityCalendar);

export default router;
