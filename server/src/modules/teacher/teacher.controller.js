import mongoose from "mongoose";
import { Assignment } from "../../models/Assignment.js";
import { Submission } from "../../models/Submission.js";
import { User } from "../../models/User.js";

/**
 * Class overview for the current teacher.
 *
 * Per-assignment counts are computed in MongoDB with an aggregation pipeline
 * ($match → $group) instead of loading every submission into memory.
 */
export async function analytics(req, res) {
    const teacherId = new mongoose.Types.ObjectId(req.user.id);

    const [assignments, totalStudents] = await Promise.all([
        Assignment.find({ teacherId }).sort({ dueDate: 1 }).select("title dueDate").lean(),
        User.countDocuments({ role: "student" })
    ]);

    const counts = await Submission.aggregate([
        { $match: { assignmentId: { $in: assignments.map(item => item._id) } } },
        {
            $group: {
                _id: "$assignmentId",
                submissionCount: { $sum: 1 },
                feedbackCount: {
                    $sum: { $cond: [{ $gt: [{ $strLenCP: { $trim: { input: { $ifNull: ["$feedback", ""] } } } }, 0] }, 1, 0] }
                }
            }
        }
    ]);
    const countsById = new Map(counts.map(item => [String(item._id), item]));

    const totalAssignments = assignments.length;
    const totalSubmissions = counts.reduce((sum, item) => sum + item.submissionCount, 0);
    const expected = totalAssignments * totalStudents;

    res.json({
        success: true,
        overview: {
            totalAssignments,
            totalStudents,
            totalSubmissions,
            pendingSubmissions: Math.max(0, expected - totalSubmissions),
            completionRate: expected > 0 ? Math.round((totalSubmissions / expected) * 100) : 0
        },
        assignments: assignments.map(assignment => {
            const stats = countsById.get(String(assignment._id));
            const submissionCount = stats?.submissionCount ?? 0;
            return {
                id: assignment._id,
                title: assignment.title,
                dueDate: assignment.dueDate,
                submissionCount,
                pendingCount: Math.max(0, totalStudents - submissionCount),
                feedbackCount: stats?.feedbackCount ?? 0
            };
        })
    });
}
