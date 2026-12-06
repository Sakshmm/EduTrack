import mongoose from "mongoose";
import { Assignment } from "../../models/Assignment.js";
import { Submission } from "../../models/Submission.js";
import { Enrollment } from "../../models/Enrollment.js";
import { teacherStudentIds } from "../../services/access.service.js";
import { Course } from "../../models/Course.js";
import { User } from "../../models/User.js";
import { AttendanceSession } from "../../models/AttendanceSession.js";
import { buildSupportRows } from "../../services/support.service.js";
import { attendancePercentage, statusCounters } from "../../services/attendance.service.js";
import { notify } from "../../services/notification.service.js";
import { notFound } from "../../utils/AppError.js";

/**
 * Students who may need academic support, across the teacher's courses
 * (optionally one course). See services/support.service.js for the rules.
 */
export async function supportOverview(req, res) {
    const teacherId = new mongoose.Types.ObjectId(req.user.id);
    const courseFilter = { teacherIds: teacherId, ...(req.validatedQuery.courseId ? { _id: req.validatedQuery.courseId } : {}) };
    const courses = await Course.find(courseFilter).select("code title").lean();
    const courseIds = courses.map(course => course._id);

    const enrollments = await Enrollment.find({ courseId: { $in: courseIds }, status: "active" }).select("courseId studentId").lean();
    const studentIds = [...new Set(enrollments.map(item => String(item.studentId)))].map(id => new mongoose.Types.ObjectId(id));

    const assignmentFilter = req.validatedQuery.courseId
        ? { teacherId, courseId: { $in: courseIds } }
        : { teacherId, $or: [{ courseId: { $in: courseIds } }, { courseId: null }] };

    const [students, assignments, attendanceRows] = await Promise.all([
        User.find({ _id: { $in: studentIds } }).select("name email").lean(),
        Assignment.find(assignmentFilter).select("dueDate courseId").lean(),
        AttendanceSession.aggregate([
            { $match: { courseId: { $in: courseIds } } },
            { $unwind: "$records" },
            { $match: { "records.studentId": { $in: studentIds } } },
            { $group: { _id: "$records.studentId", ...statusCounters } }
        ])
    ]);
    const submissions = await Submission.find({ assignmentId: { $in: assignments.map(item => item._id) }, studentId: { $in: studentIds } })
        .select("assignmentId studentId status grade submittedAt").lean();

    const attendance = new Map(attendanceRows.map(row => [String(row._id), attendancePercentage(row)]));
    const rows = buildSupportRows({ students, assignments, enrollments, submissions, attendance });
    const codeById = new Map(courses.map(course => [String(course._id), course.code]));

    res.json({
        success: true,
        courses: courses.map(course => ({ id: course._id, code: course.code, title: course.title })),
        summary: {
            students: rows.length,
            high: rows.filter(row => row.risk.level === "High").length,
            medium: rows.filter(row => row.risk.level === "Medium").length,
            low: rows.filter(row => row.risk.level === "Low").length
        },
        method: "Rule-based: overdue work not submitted, average grade, attendance, late submissions and recent inactivity. Focus-timer data is not used.",
        students: rows.map(row => ({ ...row, courses: row.courseIds.map(id => codeById.get(id)).filter(Boolean) }))
    });
}

/** Send a private support message to a student in one of the teacher's courses. */
export async function messageStudent(req, res) {
    const courseIds = await Course.distinct("_id", { teacherIds: req.user.id });
    const enrolled = await Enrollment.exists({ courseId: { $in: courseIds }, studentId: req.params.studentId, status: "active" });
    if (!enrolled) throw notFound("Student not found in your courses.");

    const teacher = await User.findById(req.user.id).select("name").lean();
    await notify([req.params.studentId], {
        type: "announcement",
        title: `Message from ${teacher.name}`,
        message: req.body.message,
        link: "/student/notifications"
    });
    res.status(201).json({ success: true, message: "Message sent. The student will see it in their notifications." });
}

/**
 * Class overview for the current teacher.
 *
 * "Expected" submissions per assignment = students who can see it (its
 * course's active roster, or for course-less assignments every student in
 * the teacher's courses). Per-assignment counts and average grades are
 * computed in MongoDB with aggregation pipelines.
 */
export async function analytics(req, res) {
    const teacherId = new mongoose.Types.ObjectId(req.user.id);

    const [assignments, allStudents] = await Promise.all([
        Assignment.find({ teacherId }).sort({ dueDate: 1 }).select("title dueDate courseId maxMarks").populate("courseId", "code").lean(),
        teacherStudentIds(teacherId)
    ]);

    const courseIds = [...new Set(assignments.filter(item => item.courseId).map(item => String(item.courseId._id)))]
        .map(id => new mongoose.Types.ObjectId(id));

    const [submissionStats, rosterSizes] = await Promise.all([
        Submission.aggregate([
            { $match: { assignmentId: { $in: assignments.map(item => item._id) } } },
            {
                $group: {
                    _id: "$assignmentId",
                    submissionCount: { $sum: 1 },
                    feedbackCount: {
                        $sum: { $cond: [{ $gt: [{ $strLenCP: { $trim: { input: { $ifNull: ["$feedback", ""] } } } }, 0] }, 1, 0] }
                    },
                    gradedCount: { $sum: { $cond: [{ $ifNull: ["$grade", false] }, 1, 0] } },
                    averagePercentage: {
                        $avg: { $cond: [{ $ifNull: ["$grade", false] }, { $multiply: [{ $divide: ["$grade.score", "$grade.maxScore"] }, 100] }, null] }
                    },
                    lateCount: { $sum: { $cond: [{ $eq: ["$status", "Late"] }, 1, 0] } }
                }
            }
        ]),
        Enrollment.aggregate([
            { $match: { courseId: { $in: courseIds }, status: "active" } },
            { $group: { _id: "$courseId", students: { $sum: 1 } } }
        ])
    ]);

    const statsById = new Map(submissionStats.map(item => [String(item._id), item]));
    const rosterById = new Map(rosterSizes.map(item => [String(item._id), item.students]));

    let expected = 0;
    let totalSubmissions = 0;

    const rows = assignments.map(assignment => {
        const audience = assignment.courseId
            ? rosterById.get(String(assignment.courseId._id)) ?? 0
            : allStudents.length;
        const stats = statsById.get(String(assignment._id));
        const submissionCount = stats?.submissionCount ?? 0;

        expected += audience;
        totalSubmissions += submissionCount;

        return {
            id: assignment._id,
            title: assignment.title,
            dueDate: assignment.dueDate,
            course: assignment.courseId ? { id: assignment.courseId._id, code: assignment.courseId.code } : null,
            maxMarks: assignment.maxMarks ?? 100,
            audience,
            submissionCount,
            pendingCount: Math.max(0, audience - submissionCount),
            feedbackCount: stats?.feedbackCount ?? 0,
            gradedCount: stats?.gradedCount ?? 0,
            lateCount: stats?.lateCount ?? 0,
            averagePercentage: stats?.averagePercentage == null ? null : Math.round(stats.averagePercentage * 10) / 10
        };
    });

    res.json({
        success: true,
        overview: {
            totalAssignments: assignments.length,
            totalStudents: allStudents.length,
            totalSubmissions,
            pendingSubmissions: Math.max(0, expected - totalSubmissions),
            completionRate: expected > 0 ? Math.round((totalSubmissions / expected) * 100) : 0
        },
        assignments: rows
    });
}
