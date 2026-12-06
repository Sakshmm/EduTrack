import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectIdParam } from "../../middleware/validate.js";
import * as submissions from "./submissions.controller.js";

const router = Router();

const feedbackSchema = z.object({
    feedback: z.string().trim().max(2000, "Feedback cannot exceed 2000 characters.").default("")
});

router.param("id", objectIdParam);
router.use(requireAuth);

// Feedback is a partial update, so PATCH is the correct verb (the teacher
// dashboard uses it). PUT stays registered for backward compatibility.
router.route("/:id/feedback")
    .patch(requireRole("teacher"), validate({ body: feedbackSchema }), submissions.saveFeedback)
    .put(requireRole("teacher"), validate({ body: feedbackSchema }), submissions.saveFeedback);

router.get("/:id/download", submissions.downloadSubmission);

export default router;
