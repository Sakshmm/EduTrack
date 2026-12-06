/**
 * All JSON API routes.
 *
 * Mounted at both /api/v1 (versioned, for new clients) and /api (the paths
 * the existing dashboards already call).
 */
import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { dbState } from "../config/db.js";
import authRoutes from "../modules/auth/auth.routes.js";
import assignmentRoutes from "../modules/assignments/assignments.routes.js";
import submissionRoutes from "../modules/submissions/submissions.routes.js";
import { listMySubmissions } from "../modules/submissions/submissions.controller.js";
import studentRoutes from "../modules/student/student.routes.js";
import teacherRoutes from "../modules/teacher/teacher.routes.js";
import departmentRoutes from "../modules/departments/departments.routes.js";
import courseRoutes from "../modules/courses/courses.routes.js";
import adminRoutes from "../modules/admin/admin.routes.js";
import directoryRoutes from "../modules/directory/directory.routes.js";
import notificationRoutes from "../modules/notifications/notifications.routes.js";

const router = Router();

/** Liveness/readiness probe for Docker and load balancers. */
router.get("/health", (req, res) => {
    const database = dbState();
    res.status(database === "connected" ? 200 : 503).json({
        status: database === "connected" ? "ok" : "degraded",
        database,
        uptimeSeconds: Math.round(process.uptime())
    });
});

router.use("/", authRoutes);
router.use("/assignments", assignmentRoutes);
router.use("/submissions", submissionRoutes);
router.get("/my-submissions", requireAuth, requireRole("student"), listMySubmissions);
router.use("/student", studentRoutes);
router.use("/teacher", teacherRoutes);
router.use("/departments", departmentRoutes);
router.use("/courses", courseRoutes);
router.use("/admin", adminRoutes);
router.use("/directory", directoryRoutes);
router.use("/notifications", notificationRoutes);

export default router;
