import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectIdParam } from "../../middleware/validate.js";
import { assignmentUpload, verifyFileSignature } from "../../middleware/upload.js";
import { createAssignmentSchema } from "./assignments.schemas.js";
import * as assignments from "./assignments.controller.js";

const router = Router();

router.param("id", objectIdParam);
router.use(requireAuth);

router.route("/")
    .get(assignments.listAssignments)
    .post(requireRole("teacher"), validate({ body: createAssignmentSchema }), assignments.createAssignment);

router.post("/:id/submit", requireRole("student"), assignments.submitAssignment);

router.post(
    "/:id/upload",
    requireRole("student"),
    assignmentUpload.single("assignmentFile"),
    verifyFileSignature,
    assignments.uploadSubmission
);

router.get("/:id/submissions", requireRole("teacher"), assignments.listAssignmentSubmissions);
router.get("/:id/similarity", requireRole("teacher"), assignments.checkSimilarity);

export default router;
