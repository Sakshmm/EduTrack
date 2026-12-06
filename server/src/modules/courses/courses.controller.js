import { Course } from "../../models/Course.js";
import { Department } from "../../models/Department.js";
import { Enrollment } from "../../models/Enrollment.js";
import { Assignment } from "../../models/Assignment.js";
import { User } from "../../models/User.js";
import { badRequest, conflict, notFound } from "../../utils/AppError.js";
import { compact } from "../../utils/object.js";
import { escapeRegex, pageMeta, toSkipLimit } from "../../utils/pagination.js";
import { findManageableCourse, visibleCourseIds } from "../../services/access.service.js";
import { recordAudit } from "../../services/audit.service.js";
import { events } from "../../events/eventBus.js";

const POPULATE = [
    { path: "departmentId", select: "name code" },
    { path: "teacherIds", select: "name email" }
];

/** Shape a course for responses, with optional student count. */
function present(course, studentCount) {
    const plain = typeof course.toJSON === "function" ? course.toJSON() : course;
    return {
        ...plain,
        id: plain._id,
        department: plain.departmentId,
        teachers: plain.teacherIds,
        ...(studentCount !== undefined ? { studentCount } : {})
    };
}

async function studentCounts(courseIds) {
    const rows = await Enrollment.aggregate([
        { $match: { courseId: { $in: courseIds }, status: "active" } },
        { $group: { _id: "$courseId", count: { $sum: 1 } } }
    ]);
    return new Map(rows.map(row => [String(row._id), row.count]));
}

async function assertDepartment(departmentId) {
    if (departmentId && !(await Department.exists({ _id: departmentId }))) {
        throw badRequest("Department not found.");
    }
}

async function assertUsersHaveRole(ids, role, label) {
    if (!ids?.length) return;
    const found = await User.countDocuments({ _id: { $in: ids }, role, isActive: { $ne: false } });
    if (found !== new Set(ids.map(String)).size) throw badRequest(`Every ${label} must be an active ${role} account.`);
}

export async function listCourses(req, res) {
    const { q, departmentId, status, ...paging } = req.validatedQuery;
    const visible = await visibleCourseIds(req.user);

    const filter = compact({
        _id: visible ? { $in: visible } : undefined,
        departmentId,
        isActive: status === "all" ? undefined : status === "active" ? { $ne: false } : false
    });
    if (q) {
        const pattern = new RegExp(escapeRegex(q), "i");
        filter.$or = [{ code: pattern }, { title: pattern }];
    }

    const { skip, limit } = toSkipLimit(paging);
    const [courses, total] = await Promise.all([
        Course.find(filter).sort({ code: 1 }).skip(skip).limit(limit).populate(POPULATE).lean(),
        Course.countDocuments(filter)
    ]);
    const counts = await studentCounts(courses.map(course => course._id));

    res.json({
        success: true,
        courses: courses.map(course => present(course, counts.get(String(course._id)) ?? 0)),
        pagination: pageMeta(paging, total)
    });
}

export async function getCourse(req, res) {
    const visible = await visibleCourseIds(req.user);
    if (visible && !visible.some(id => String(id) === req.params.id)) throw notFound("Course not found.");

    const course = await Course.findById(req.params.id).populate(POPULATE).lean();
    if (!course) throw notFound("Course not found.");

    const [counts, assignmentCount] = await Promise.all([
        studentCounts([course._id]),
        Assignment.countDocuments({ courseId: course._id })
    ]);

    res.json({
        success: true,
        course: { ...present(course, counts.get(String(course._id)) ?? 0), assignmentCount }
    });
}

export async function createCourse(req, res) {
    await assertDepartment(req.body.departmentId);
    await assertUsersHaveRole(req.body.teacherIds, "teacher", "teacher");

    const course = await Course.create(req.body);
    await recordAudit(req, "course.create", "Course", course._id, { code: course.code });

    res.status(201).json({
        success: true,
        message: "Course created.",
        course: present(await course.populate(POPULATE), 0)
    });
}

export async function updateCourse(req, res) {
    const changes = compact(req.body);
    await assertDepartment(changes.departmentId);
    await assertUsersHaveRole(changes.teacherIds, "teacher", "teacher");

    const course = await Course.findByIdAndUpdate(req.params.id, changes, {
        returnDocument: "after",
        runValidators: true
    }).populate(POPULATE);
    if (!course) throw notFound("Course not found.");

    await recordAudit(req, "course.update", "Course", course._id, { fields: Object.keys(changes) });
    res.json({ success: true, message: "Course updated.", course: present(course) });
}

/**
 * Hard delete is only allowed for an empty course. A course with students or
 * assignments holds academic records, so it should be deactivated instead.
 */
export async function deleteCourse(req, res) {
    const course = await Course.findById(req.params.id);
    if (!course) throw notFound("Course not found.");

    const [enrollments, assignments] = await Promise.all([
        Enrollment.countDocuments({ courseId: course._id }),
        Assignment.countDocuments({ courseId: course._id })
    ]);
    if (enrollments || assignments) {
        throw conflict("This course has enrollments or assignments. Deactivate it instead of deleting it.");
    }

    await course.deleteOne();
    await recordAudit(req, "course.delete", "Course", course._id, { code: course.code });
    res.json({ success: true, message: "Course deleted." });
}

/* ---------------- Roster ---------------- */

export async function listCourseStudents(req, res) {
    const course = await findManageableCourse(req.params.id, req.user);
    const status = req.query.status === "dropped" ? "dropped" : "active";

    const enrollments = await Enrollment.find({ courseId: course._id, status })
        .populate("studentId", "name email isActive")
        .sort({ enrolledAt: 1 })
        .lean();

    res.json({
        success: true,
        students: enrollments
            .filter(item => item.studentId)
            .map(item => ({
                id: item.studentId._id,
                name: item.studentId.name,
                email: item.studentId.email,
                isActive: item.studentId.isActive !== false,
                enrollmentStatus: item.status,
                enrolledAt: item.enrolledAt
            }))
    });
}

/** Enroll students; re-activates previously dropped enrollments. Idempotent. */
export async function enrollStudents(req, res) {
    const course = await findManageableCourse(req.params.id, req.user);
    const studentIds = [...new Set(req.body.studentIds.map(String))];
    await assertUsersHaveRole(studentIds, "student", "student");

    const existing = await Enrollment.find({ courseId: course._id, studentId: { $in: studentIds } }).lean();
    const byStudent = new Map(existing.map(item => [String(item.studentId), item]));

    const toCreate = studentIds.filter(id => !byStudent.has(id));
    const toReactivate = existing.filter(item => item.status !== "active").map(item => item._id);

    if (toCreate.length) {
        await Enrollment.insertMany(toCreate.map(studentId => ({ courseId: course._id, studentId })), { ordered: false });
    }
    if (toReactivate.length) {
        await Enrollment.updateMany({ _id: { $in: toReactivate } }, { status: "active", enrolledAt: new Date() });
    }

    const newlyActive = [...toCreate, ...existing.filter(item => item.status !== "active").map(item => String(item.studentId))];
    await recordAudit(req, "enrollment.add", "Course", course._id, { students: newlyActive.length });
    if (newlyActive.length) events.emit("course.enrolled", { course, studentIds: newlyActive });

    res.status(201).json({
        success: true,
        message: `${newlyActive.length} student(s) enrolled.`,
        enrolled: toCreate.length,
        reactivated: toReactivate.length,
        alreadyEnrolled: studentIds.length - newlyActive.length
    });
}

export async function dropStudent(req, res) {
    const course = await findManageableCourse(req.params.id, req.user);
    const enrollment = await Enrollment.findOneAndUpdate(
        { courseId: course._id, studentId: req.params.studentId, status: "active" },
        { status: "dropped" },
        { returnDocument: "after" }
    );
    if (!enrollment) throw notFound("This student is not enrolled in the course.");

    await recordAudit(req, "enrollment.drop", "Course", course._id, { studentId: req.params.studentId });
    res.json({ success: true, message: "Student removed from the course." });
}
