import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectIdParam } from "../../middleware/validate.js";
import * as departments from "./departments.controller.js";

const router = Router();

const fields = {
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
    code: z.string().trim().min(2, "Code must be 2–12 characters.").max(12)
        .regex(/^[A-Za-z0-9-]+$/, "Code may only contain letters, numbers and dashes."),
    description: z.string().trim().max(1000)
};

const createSchema = z.object({ ...fields, description: fields.description.default("") });

// Explicitly optional (no defaults), so an update never resets fields it did not mention.
const updateSchema = z.object({
    name: fields.name.optional(),
    code: fields.code.optional(),
    description: fields.description.optional()
}).refine(body => Object.values(body).some(value => value !== undefined), "Nothing to update.");

router.param("id", objectIdParam);
router.use(requireAuth);

router.route("/")
    .get(departments.listDepartments)
    .post(requireRole("admin"), validate({ body: createSchema }), departments.createDepartment);

router.route("/:id")
    .patch(requireRole("admin"), validate({ body: updateSchema }), departments.updateDepartment)
    .delete(requireRole("admin"), departments.deleteDepartment);

export default router;
