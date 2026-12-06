import express from "express";

import {
    createAssignment,
    getAssignments
} from "../controllers/assignmentController.js";

import {
    requireAuth,
    requireRole
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", requireAuth, requireRole("teacher"), createAssignment);

router.get("/", requireAuth, getAssignments);

export default router;