import path from "node:path";
import { Assignment } from "../../models/Assignment.js";
import { Submission } from "../../models/Submission.js";
import { badRequest, notFound } from "../../utils/AppError.js";
import { extractFileText } from "../../services/fileText.service.js";
import { removeFile } from "../../services/storage.service.js";
import { compareSubmissions } from "../../services/similarity.service.js";

const statusFor = assignment => (new Date() > new Date(assignment.dueDate) ? "Late" : "Submitted");

/** Load an assignment owned by the current teacher, or 404. */
async function findOwnedAssignment(id, teacherId) {
    const assignment = await Assignment.findOne({ _id: id, teacherId });
    if (!assignment) throw notFound("Assignment not found.");
    return assignment;
}

async function ensureNotSubmitted(assignmentId, studentId) {
    const existing = await Submission.exists({ assignmentId, studentId });
    if (existing) throw badRequest("You have already submitted this assignment.");
}

export async function createAssignment(req, res) {
    const assignment = await Assignment.create({ ...req.body, teacherId: req.user.id });
    res.status(201).json({ success: true, message: "Assignment created successfully.", assignment });
}

export async function listAssignments(req, res) {
    const filter = req.user.role === "teacher" ? { teacherId: req.user.id } : {};
    const assignments = await Assignment.find(filter).sort({ dueDate: 1 });
    res.json({ success: true, assignments });
}

/** Mark an assignment as submitted without a file. */
export async function submitAssignment(req, res) {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) throw notFound("Assignment not found.");

    await ensureNotSubmitted(assignment._id, req.user.id);

    const submission = await Submission.create({
        assignmentId: assignment._id,
        studentId: req.user.id,
        status: statusFor(assignment)
    });

    res.status(201).json({ success: true, message: "Assignment submitted successfully.", submission });
}

/** Submit with a file. Any early exit deletes the already-saved upload. */
export async function uploadSubmission(req, res) {
    const file = req.file;

    try {
        const assignment = await Assignment.findById(req.params.id);
        if (!assignment) throw notFound("Assignment not found.");
        if (!file) throw badRequest("Please select a file.");

        await ensureNotSubmitted(assignment._id, req.user.id);

        const submission = await Submission.create({
            assignmentId: assignment._id,
            studentId: req.user.id,
            status: statusFor(assignment),
            fileName: path.basename(file.originalname),
            filePath: file.filename,
            extractedText: await extractFileText(file.path)
        });

        res.status(201).json({
            success: true,
            message: "File uploaded successfully.",
            submission: {
                id: submission._id,
                assignmentId: submission.assignmentId,
                status: submission.status,
                fileName: submission.fileName,
                submittedAt: submission.submittedAt
            }
        });
    } catch (error) {
        if (file) await removeFile(file.path);
        throw error;
    }
}

export async function listAssignmentSubmissions(req, res) {
    const assignment = await findOwnedAssignment(req.params.id, req.user.id);

    const submissions = await Submission.find({ assignmentId: assignment._id })
        .select("-extractedText -filePath")
        .populate("studentId", "name email")
        .lean();

    // Flattened into the shape the teacher dashboard reads.
    res.json({
        success: true,
        submissions: submissions.map(item => ({
            id: item._id,
            _id: item._id,
            assignmentId: item.assignmentId,
            studentId: item.studentId?._id,
            studentName: item.studentId?.name || "Student",
            studentEmail: item.studentId?.email || "",
            submittedAt: item.submittedAt,
            status: item.status,
            feedback: item.feedback,
            fileName: item.fileName
        }))
    });
}

export async function checkSimilarity(req, res) {
    const assignment = await findOwnedAssignment(req.params.id, req.user.id);

    const submissions = await Submission.find({
        assignmentId: assignment._id,
        extractedText: { $ne: "" }
    }).populate("studentId", "name email");

    res.json({
        success: true,
        assignmentTitle: assignment.title,
        totalSubmissions: submissions.length,
        method: "Jaccard similarity of word sets (words longer than 2 characters). " +
            "A screening signal for review, not proof of plagiarism.",
        comparisons: compareSubmissions(submissions)
    });
}
