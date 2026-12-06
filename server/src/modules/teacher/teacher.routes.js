import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import * as teacher from "./teacher.controller.js";

const router = Router();

router.use(requireAuth, requireRole("teacher"));
router.get("/analytics", teacher.analytics);

export default router;
