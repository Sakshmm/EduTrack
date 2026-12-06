/**
 * Course attendance, mounted at /api/courses/:id/attendance (mergeParams
 * gives access to the parent route's :id). Admins or the course's own
 * teachers only; checked by findManageableCourse in the controller.
 */
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectId } from "../../middleware/validate.js";
import { ATTENDANCE_STATUSES } from "../../models/AttendanceSession.js";
import * as attendance from "./attendance.controller.js";

const router = Router({ mergeParams: true });

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the YYYY-MM-DD format.");

const sessionSchema = z.object({
    topic: z.string().trim().max(200).default(""),
    records: z.array(z.object({
        studentId: objectId,
        status: z.enum(ATTENDANCE_STATUSES, { error: "Status must be present, absent, late or excused." })
    })).min(1, "Mark at least one student.").max(500)
});

const rangeQuery = z.object({ from: day.optional(), to: day.optional() });

router.use(requireAuth, requireRole("teacher", "admin"));

router.get("/", validate({ query: rangeQuery }), attendance.listSessions);
// Declared before "/:date" so "summary" is not treated as a date.
router.get("/summary", attendance.courseSummary);

router.route("/:date")
    .get(attendance.getSession)
    .put(validate({ body: sessionSchema }), attendance.saveSession)
    .delete(attendance.deleteSession);

export default router;
