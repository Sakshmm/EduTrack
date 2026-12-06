import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectIdParam } from "../../middleware/validate.js";
import { assignmentUpload, verifyFileSignature } from "../../middleware/upload.js";
import { createAssignmentSchema, listAssignmentsQuery, updateAssignmentSchema } from "./assignments.schemas.js";
import * as assignments from "./assignments.controller.js";

const router = Router();

router.param("id", objectIdParam);
router.use(requireAuth);

// Reads are scoped by role (students: enrolled courses only).
router.route("/")
    .get(validate({ query: listAssignmentsQuery }), assignments.listAssignments)
    .post(requireRole("teacher"), validate({ body: createAssignmentSchema }), assignments.createAssignment);

router.route("/:id")
    .get(assignments.getAssignment)
    .patch(requireRole("teacher", "admin"), validate({ body: updateAssignmentSchema }), assignments.updateAssignment)
    .delete(requireRole("teacher", "admin"), assignments.deleteAssignment);

router.post("/:id/submit", requireRole("student"), assignments.submitAssignment);

router.post(
    "/:id/upload",
    requireRole("student"),
    assignmentUpload.single("assignmentFile"),
    verifyFileSignature,
    assignments.uploadSubmission
);

router.get("/:id/submissions", requireRole("teacher", "admin"), assignments.listAssignmentSubmissions);
router.get("/:id/similarity", requireRole("teacher", "admin"), assignments.checkSimilarity);
router.get("/:id/grades.csv", requireRole("teacher", "admin"), assignments.exportGradesCsv);

export default router;
