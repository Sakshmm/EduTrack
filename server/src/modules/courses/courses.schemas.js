import { z } from "zod";
import { objectId } from "../../middleware/validate.js";
import { paginationQuery } from "../../utils/pagination.js";

const fields = {
    code: z.string().trim().min(2, "Course code must be 2–20 characters.").max(20)
        .regex(/^[A-Za-z0-9-]+$/, "Course code may only contain letters, numbers and dashes."),
    title: z.string().trim().min(2, "Title must be at least 2 characters.").max(160),
    description: z.string().trim().max(2000),
    departmentId: objectId,
    teacherIds: z.array(objectId).max(10, "A course can have at most 10 teachers."),
    credits: z.coerce.number().min(0).max(30),
    semester: z.string().trim().max(40),
    isActive: z.boolean()
};

export const createCourseSchema = z.object({
    code: fields.code,
    title: fields.title,
    description: fields.description.default(""),
    departmentId: fields.departmentId,
    teacherIds: fields.teacherIds.default([]),
    credits: fields.credits.default(3),
    semester: fields.semester.default("")
});

export const updateCourseSchema = z.object(
    Object.fromEntries(Object.entries(fields).map(([key, schema]) => [key, schema.optional()]))
).refine(body => Object.values(body).some(value => value !== undefined), "Nothing to update.");

export const listCoursesQuery = z.object({
    ...paginationQuery,
    departmentId: objectId.optional(),
    status: z.enum(["active", "inactive", "all"]).default("active")
});

export const enrollSchema = z.object({
    studentIds: z.array(objectId).min(1, "Choose at least one student.").max(200)
});
