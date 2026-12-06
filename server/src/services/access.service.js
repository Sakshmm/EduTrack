/**
 * Who may see what. Every visibility rule lives here so controllers cannot
 * drift apart.
 *
 * Assignment visibility for a STUDENT:
 *   1. assignments of courses they are actively enrolled in, and
 *   2. course-less assignments (created before courses existed, or by the
 *      original teacher dashboard) whose teacher teaches at least one of
 *      the student's enrolled courses ("authorized teachers").
 * A student with no enrollments sees no assignments.
 *
 * TEACHERS see and manage the assignments they created. ADMINS see all.
 */
import { Course } from "../models/Course.js";
import { Enrollment } from "../models/Enrollment.js";
import { notFound } from "../utils/AppError.js";

/** Course ids the student is actively enrolled in, and those courses' teachers. */
export async function studentScope(studentId) {
    const courseIds = await Enrollment.distinct("courseId", { studentId, status: "active" });
    const teacherIds = courseIds.length
        ? await Course.distinct("teacherIds", { _id: { $in: courseIds } })
        : [];
    return { courseIds, teacherIds };
}

/** Mongo filter for the assignments a student may see. */
export function studentAssignmentFilter({ courseIds, teacherIds }) {
    return {
        $or: [
            { courseId: { $in: courseIds } },
            { courseId: null, teacherId: { $in: teacherIds } }
        ]
    };
}

/** Mongo filter for the assignments a user may see, by role. */
export async function assignmentFilterFor(user) {
    if (user.role === "admin") return {};
    if (user.role === "teacher") return { teacherId: user.id };
    return studentAssignmentFilter(await studentScope(user.id));
}

/** Course ids the user may see, or null meaning "all" (admin). */
export async function visibleCourseIds(user) {
    if (user.role === "admin") return null;
    if (user.role === "teacher") return Course.distinct("_id", { teacherIds: user.id });
    return Enrollment.distinct("courseId", { studentId: user.id, status: "active" });
}

/**
 * Load a course the user is allowed to manage (admin, or one of its
 * teachers). Responds 404 rather than 403 for courses the user cannot
 * manage, so course ids cannot be probed.
 */
export async function findManageableCourse(courseId, user) {
    const filter = user.role === "admin" ? { _id: courseId } : { _id: courseId, teacherIds: user.id };
    const course = await Course.findOne(filter);
    if (!course) throw notFound("Course not found.");
    return course;
}

/**
 * Student ids who can see an assignment: everyone actively enrolled in its
 * course, or (for course-less assignments) in any course its teacher teaches.
 */
export async function assignmentAudience(assignment) {
    const courseIds = assignment.courseId
        ? [assignment.courseId]
        : await Course.distinct("_id", { teacherIds: assignment.teacherId });

    if (!courseIds.length) return [];
    return Enrollment.distinct("studentId", { courseId: { $in: courseIds }, status: "active" });
}

/** Distinct students actively enrolled in any of the teacher's courses. */
export async function teacherStudentIds(teacherId) {
    const courseIds = await Course.distinct("_id", { teacherIds: teacherId });
    if (!courseIds.length) return [];
    return Enrollment.distinct("studentId", { courseId: { $in: courseIds }, status: "active" });
}
