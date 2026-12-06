import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectIdParam } from "../../middleware/validate.js";
import { auditQuery, createUserSchema, listUsersQuery, updateUserSchema } from "./admin.schemas.js";
import * as admin from "./admin.controller.js";

const router = Router();

router.param("id", objectIdParam);
// Every route in this module is admin-only.
router.use(requireAuth, requireRole("admin"));

router.get("/overview", admin.overview);
router.get("/system", admin.system);
router.get("/system/event-loop-demo", admin.eventLoopDemo);
router.get("/audit-logs", validate({ query: auditQuery }), admin.auditLogs);

router.route("/users")
    .get(validate({ query: listUsersQuery }), admin.listUsers)
    .post(validate({ body: createUserSchema }), admin.createUser);

router.patch("/users/:id", validate({ body: updateUserSchema }), admin.updateUser);

export default router;
