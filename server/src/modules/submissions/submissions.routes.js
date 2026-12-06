import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectIdParam } from "../../middleware/validate.js";
import { assignmentUpload, verifyFileSignature } from "../../middleware/upload.js";
import * as submissions from "./submissions.controller.js";

const router = Router();

const feedback = z.string().trim().max(2000, "Feedback cannot exceed 2000 characters.");
const feedbackSchema = z.object({ feedback: feedback.default("") });
const gradeSchema = z.object({
    score: z.coerce.number({ error: "Enter a score." }).min(0, "Score cannot be negative."),
    feedback: feedback.optional()
});
const downloadQuery = z.object({ attempt: z.coerce.number().int().min(1).optional() });

router.param("id", objectIdParam);
router.use(requireAuth);

router.get("/:id", submissions.getSubmission);

// Feedback is a partial update, so PATCH is the correct verb (the teacher
// dashboard uses it). PUT stays registered for backward compatibility.
router.route("/:id/feedback")
    .patch(requireRole("teacher", "admin"), validate({ body: feedbackSchema }), submissions.saveFeedback)
    .put(requireRole("teacher", "admin"), validate({ body: feedbackSchema }), submissions.saveFeedback);

router.patch("/:id/grade", requireRole("teacher", "admin"), validate({ body: gradeSchema }), submissions.gradeSubmission);

router.post(
    "/:id/resubmit",
    requireRole("student"),
    assignmentUpload.single("assignmentFile"),
    verifyFileSignature,
    submissions.resubmit
);

router.get("/:id/download", validate({ query: downloadQuery }), submissions.downloadSubmission);

export default router;
