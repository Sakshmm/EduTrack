import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectId, objectIdParam } from "../../middleware/validate.js";
import { forbidden } from "../../utils/AppError.js";
import * as notifications from "./notifications.controller.js";

const router = Router();

const listQuery = z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    unread: z.enum(["true", "false"]).optional().transform(value => value === "true")
});

const announcementSchema = z.object({
    title: z.string().trim().min(3, "Title must be at least 3 characters.").max(120),
    message: z.string().trim().max(1000).default(""),
    audience: z.enum(["all", "students", "teachers"]).optional(),
    courseId: objectId.optional()
}).refine(body => Boolean(body.audience) !== Boolean(body.courseId), "Choose either an audience or a course.");

/** Teachers may only announce to a course (ownership checked in the controller). */
function announcementScope(req, res, next) {
    if (req.user.role === "teacher" && !req.body.courseId) {
        return next(forbidden("Teachers can only send announcements to their own courses."));
    }
    next();
}

router.param("id", objectIdParam);
router.use(requireAuth);

router.get("/", validate({ query: listQuery }), notifications.listNotifications);
router.get("/unread-count", notifications.unreadCount);
router.patch("/read-all", notifications.markAllRead);
router.patch("/:id/read", notifications.markRead);
router.delete("/:id", notifications.deleteNotification);

router.post(
    "/announcements",
    requireRole("admin", "teacher"),
    validate({ body: announcementSchema }),
    announcementScope,
    notifications.announce
);
router.post("/jobs/deadline-reminders", requireRole("admin"), notifications.runReminders);

export default router;
