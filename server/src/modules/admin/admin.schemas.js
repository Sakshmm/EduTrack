import { z } from "zod";
import { objectId } from "../../middleware/validate.js";
import { paginationQuery } from "../../utils/pagination.js";
import { ROLES } from "../../models/User.js";

const password = z.string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password cannot exceed 128 characters.");

export const createUserSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
    email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
    password,
    role: z.enum(ROLES, { error: "Role must be student, teacher or admin." }),
    departmentId: objectId.nullable().default(null)
});

export const updateUserSchema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    role: z.enum(ROLES).optional(),
    departmentId: objectId.nullable().optional(),
    isActive: z.boolean().optional(),
    password: password.optional()
}).refine(body => Object.values(body).some(value => value !== undefined), "Nothing to update.");

export const listUsersQuery = z.object({
    ...paginationQuery,
    role: z.enum(ROLES).optional(),
    departmentId: objectId.optional(),
    status: z.enum(["active", "inactive", "all"]).default("all")
});

export const auditQuery = z.object({
    ...paginationQuery,
    action: z.string().trim().max(60).optional()
});
