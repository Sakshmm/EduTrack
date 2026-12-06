import mongoose from "mongoose";
import { Assignment } from "../../models/Assignment.js";
import { Submission } from "../../models/Submission.js";
import { Enrollment } from "../../models/Enrollment.js";
import { teacherStudentIds } from "../../services/access.service.js";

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
