import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectIdParam } from "../../middleware/validate.js";
import { createCourseSchema, enrollSchema, listCoursesQuery, updateCourseSchema } from "./courses.schemas.js";
import * as courses from "./courses.controller.js";
import attendanceRoutes from "../attendance/attendance.routes.js";

const router = Router();

router.param("id", objectIdParam);
router.param("studentId", objectIdParam);
router.use(requireAuth);

// Listing and reading are scoped by role inside the controller.
router.route("/")
    .get(validate({ query: listCoursesQuery }), courses.listCourses)
    .post(requireRole("admin"), validate({ body: createCourseSchema }), courses.createCourse);

router.route("/:id")
    .get(courses.getCourse)
    .patch(requireRole("admin"), validate({ body: updateCourseSchema }), courses.updateCourse)
    .delete(requireRole("admin"), courses.deleteCourse);

// Roster: admins, or teachers of this course (checked in the controller).
router.get("/:id/students", requireRole("admin", "teacher"), courses.listCourseStudents);
router.post("/:id/enrollments", requireRole("admin", "teacher"), validate({ body: enrollSchema }), courses.enrollStudents);
router.delete("/:id/enrollments/:studentId", requireRole("admin", "teacher"), courses.dropStudent);

router.use("/:id/attendance", attendanceRoutes);

export default router;
