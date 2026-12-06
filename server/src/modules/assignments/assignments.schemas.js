import { z } from "zod";
import { objectId } from "../../middleware/validate.js";
import { paginationQuery } from "../../utils/pagination.js";

const title = z.string({ error: "Title and due date are required." })
    .trim()
    .min(1, "Title and due date are required.")
    .max(200, "Title cannot exceed 200 characters.");
const description = z.string().trim().max(5000, "Description cannot exceed 5000 characters.");
const dueDate = z.coerce.date({ error: "Title and due date are required." });
const maxMarks = z.coerce.number().int("Maximum marks must be a whole number.")
    .min(1, "Maximum marks must be between 1 and 1000.").max(1000, "Maximum marks must be between 1 and 1000.");

export const createAssignmentSchema = z.object({
    title,
    description: description.default(""),
    dueDate,
    // Optional so the original teacher dashboard (which has no course
    // picker) keeps working; see services/access.service.js.
    courseId: objectId.nullable().default(null),
    maxMarks: maxMarks.default(100),
    allowLateSubmissions: z.boolean().default(true)
});

export const updateAssignmentSchema = z.object({
    title: title.optional(),
    description: description.optional(),
    dueDate: dueDate.optional(),
    courseId: objectId.nullable().optional(),
    maxMarks: maxMarks.optional(),
    allowLateSubmissions: z.boolean().optional()
}).refine(body => Object.values(body).some(value => value !== undefined), "Nothing to update.");

export const listAssignmentsQuery = z.object({
    ...paginationQuery,
    courseId: objectId.optional(),
    when: z.enum(["all", "upcoming", "overdue"]).default("all"),
    sort: z.enum(["dueDate", "-dueDate", "-createdAt"]).default("dueDate")
});
