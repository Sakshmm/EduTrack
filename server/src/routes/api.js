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

export default router;
