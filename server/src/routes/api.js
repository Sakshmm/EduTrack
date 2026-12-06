/**
 * All JSON API routes.
 *
 * Mounted at both /api/v1 (versioned, for new clients) and /api (the paths
 * the existing dashboards already call).
 */
import { Router } from "express";
import copilotRoutes from "../modules/copilot/copilot.routes.js";
import placementRoutes from "../modules/placement/placement.routes.js";
import studyRoomRoutes from "../modules/studyRooms/studyRooms.routes.js";
import { cacheInfo } from "../services/cache.service.js";
import { eventLoopDelay } from "../services/runtime.service.js";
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
        uptimeSeconds: Math.round(process.uptime()),
        eventLoopDelayMs: eventLoopDelay(),
        memoryMb: Math.round(process.memoryUsage().rss / 1048576),
        cache: cacheInfo()
    });
});

router.use("/copilot", copilotRoutes);
router.use("/placement", placementRoutes);
router.use("/study-rooms", studyRoomRoutes);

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
