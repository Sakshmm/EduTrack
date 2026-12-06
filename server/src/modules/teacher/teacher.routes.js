import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectId, objectIdParam } from "../../middleware/validate.js";
import * as teacher from "./teacher.controller.js";

const router = Router();

const supportQuery = z.object({ courseId: objectId.optional() });
const messageSchema = z.object({
    message: z.string().trim().min(5, "Write at least a short message.").max(1000, "Message cannot exceed 1000 characters.")
});

router.param("studentId", objectIdParam);
router.use(requireAuth, requireRole("teacher"));

router.get("/analytics", teacher.analytics);
router.get("/support", validate({ query: supportQuery }), teacher.supportOverview);
router.post("/support/:studentId/message", validate({ body: messageSchema }), teacher.messageStudent);

export default router;
