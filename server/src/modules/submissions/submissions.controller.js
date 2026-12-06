import { Submission } from "../../models/Submission.js";
import { forbidden, notFound } from "../../utils/AppError.js";
import { resolveStoredFile } from "../../services/storage.service.js";

export async function listMySubmissions(req, res) {
    const submissions = await Submission.find({ studentId: req.user.id })
        .select("-extractedText -filePath")
        .sort({ submittedAt: -1 })
        .populate("assignmentId", "title dueDate")
        .lean();

    res.json({
        success: true,
        submissions: submissions.map(item => ({
            id: item._id,
            assignmentId: item.assignmentId?._id,
            title: item.assignmentId?.title || "Assignment",
            submittedAt: item.submittedAt,
            status: item.status,
            feedback: item.feedback,
            fileName: item.fileName
        }))
    });
}

/** Load a submission and check the teacher owns its assignment. */
async function findReviewableSubmission(id, teacherId) {
    const submission = await Submission.findById(id).populate("assignmentId", "teacherId");
    if (!submission || !submission.assignmentId) throw notFound("Submission not found.");
    if (String(submission.assignmentId.teacherId) !== teacherId) {
        throw forbidden("You cannot review this submission.");
    }
    return submission;
}

export async function saveFeedback(req, res) {
    const submission = await findReviewableSubmission(req.params.id, req.user.id);

    submission.feedback = req.body.feedback;
    submission.status = "Reviewed";
    await submission.save();

    res.json({
        success: true,
        message: "Feedback saved successfully.",
        submission: { id: submission._id, status: submission.status, feedback: submission.feedback }
    });
}

/**
 * Students may download their own file; teachers may download files for
 * their own assignments. res.download streams the file from disk.
 */
export async function downloadSubmission(req, res) {
    const submission = await Submission.findById(req.params.id).populate("assignmentId", "teacherId");
    if (!submission || !submission.filePath) throw notFound("File not found.");

    const { role, id } = req.user;
    const isOwner = role === "student" && String(submission.studentId) === id;
    const isTeacher = role === "teacher" && String(submission.assignmentId?.teacherId) === id;
    if (!isOwner && !isTeacher) throw forbidden("Access denied.");

    const absolutePath = await resolveStoredFile(submission.filePath);
    if (!absolutePath) throw notFound("File is missing from server.");

    res.download(absolutePath, submission.fileName || "submission");
}
