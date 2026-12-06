import path from "node:path";
import { MAX_ATTEMPTS, Submission } from "../../models/Submission.js";
import { badRequest, conflict, forbidden, notFound } from "../../utils/AppError.js";
import { pipeline } from "node:stream/promises";
import { removeFile, storage } from "../../services/storage.service.js";
import { extractFileText } from "../../services/fileText.service.js";
import { events } from "../../events/eventBus.js";
import { presentSubmission } from "./submissions.presenter.js";

const ASSIGNMENT_FIELDS = "title teacherId maxMarks dueDate allowLateSubmissions courseId";

/**
 * Load a submission and check access:
 *   - "view":   the student who owns it, the assignment's teacher, or an admin
 *   - "review": the assignment's teacher or an admin
 *   - "own":    only the student who owns it
 */
async function loadSubmission(id, user, mode) {
    const submission = await Submission.findById(id).populate("assignmentId", ASSIGNMENT_FIELDS);
    if (!submission || !submission.assignmentId) throw notFound("Submission not found.");

    const isOwner = user.role === "student" && String(submission.studentId) === user.id;
    const isTeacher = user.role === "teacher" && String(submission.assignmentId.teacherId) === user.id;
    const isAdmin = user.role === "admin";

    const allowed = {
        view: isOwner || isTeacher || isAdmin,
        review: isTeacher || isAdmin,
        own: isOwner
    }[mode];

    if (!allowed) {
        throw forbidden(mode === "review" ? "You cannot review this submission." : "Access denied.");
    }
    return submission;
}

export async function listMySubmissions(req, res) {
    const submissions = await Submission.find({ studentId: req.user.id })
        .select("-extractedText")
        .sort({ submittedAt: -1 })
        .populate({ path: "assignmentId", select: "title dueDate maxMarks courseId", populate: { path: "courseId", select: "code title" } });

    res.json({
        success: true,
        submissions: submissions.map(item => ({
            ...presentSubmission(item),
            title: item.assignmentId?.title || "Assignment",
            dueDate: item.assignmentId?.dueDate,
            course: item.assignmentId?.courseId
                ? { id: item.assignmentId.courseId._id, code: item.assignmentId.courseId.code, title: item.assignmentId.courseId.title }
                : null
        }))
    });
}

export async function getSubmission(req, res) {
    const submission = await loadSubmission(req.params.id, req.user, "view");
    await submission.populate("studentId", "name email");

    res.json({
        success: true,
        submission: {
            ...presentSubmission(submission),
            assignment: {
                id: submission.assignmentId._id,
                title: submission.assignmentId.title,
                maxMarks: submission.assignmentId.maxMarks ?? 100,
                dueDate: submission.assignmentId.dueDate
            },
            student: { id: submission.studentId._id, name: submission.studentId.name, email: submission.studentId.email },
            studentId: submission.studentId._id
        }
    });
}

export async function saveFeedback(req, res) {
    const submission = await loadSubmission(req.params.id, req.user, "review");

    submission.feedback = req.body.feedback;
    submission.status = "Reviewed";
    await submission.save();
    events.emit("submission.graded", { submission, assignment: submission.assignmentId, kind: "feedback" });

    res.json({
        success: true,
        message: "Feedback saved successfully.",
        submission: { id: submission._id, status: submission.status, feedback: submission.feedback }
    });
}

export async function gradeSubmission(req, res) {
    const submission = await loadSubmission(req.params.id, req.user, "review");
    const maxScore = submission.assignmentId.maxMarks ?? 100;
    const { score, feedback } = req.body;

    if (score > maxScore) throw badRequest(`Score cannot be more than the maximum of ${maxScore}.`);

    submission.grade = { score, maxScore, gradedBy: req.user.id, gradedAt: new Date() };
    if (feedback !== undefined) submission.feedback = feedback;
    submission.status = "Reviewed";
    await submission.save();
    events.emit("submission.graded", { submission, assignment: submission.assignmentId, kind: "grade" });

    res.json({ success: true, message: "Grade saved.", submission: presentSubmission(submission) });
}

/**
 * Replace the submitted file with a new version. The previous version is
 * kept in `history` (and on disk) so teachers can see what changed.
 * Allowed until a teacher reviews/grades the work, up to MAX_ATTEMPTS.
 */
export async function resubmit(req, res) {
    const file = req.file;
    try {
        if (!file) throw badRequest("Please select a file.");
        const submission = await loadSubmission(req.params.id, req.user, "own");
        const assignment = submission.assignmentId;

        if (submission.isLocked()) throw conflict("Your teacher has already reviewed this submission, so it can no longer be changed.");
        if (submission.attempt >= MAX_ATTEMPTS) throw conflict(`You have reached the maximum of ${MAX_ATTEMPTS} attempts.`);

        const late = new Date() > new Date(assignment.dueDate);
        if (late && assignment.allowLateSubmissions === false) {
            throw badRequest("The deadline has passed and this assignment does not accept late submissions.");
        }

        submission.history.push({
            attempt: submission.attempt,
            fileName: submission.fileName,
            filePath: submission.filePath,
            status: submission.status,
            submittedAt: submission.submittedAt
        });
        const extractedText = await extractFileText(file.path);
        const storedKey = await storage.persist(file.path);

        submission.attempt += 1;
        submission.fileName = path.basename(file.originalname);
        submission.filePath = storedKey;
        submission.extractedText = extractedText;
        submission.submittedAt = new Date();
        submission.status = late ? "Late" : "Submitted";
        await submission.save();

        events.emit("submission.created", { submission, assignment, resubmission: true });
        res.json({ success: true, message: `Version ${submission.attempt} submitted.`, submission: presentSubmission(submission) });
    } catch (error) {
        if (file) await removeFile(file.path);
        throw error;
    }
}

/**
 * Download the current file, or an earlier version with ?attempt=N.
 * Students may download their own files; teachers files for their own
 * assignments; admins any. The file is streamed from the storage driver
 * (local disk or S3) straight into the response.
 */
export async function downloadSubmission(req, res) {
    const submission = await loadSubmission(req.params.id, req.user, "view");
    const attempt = req.validatedQuery.attempt ?? submission.attempt;

    const version = attempt === submission.attempt
        ? { fileName: submission.fileName, filePath: submission.filePath }
        : submission.history.find(item => item.attempt === attempt);

    if (!version?.filePath) throw notFound("File not found.");

    const file = await storage.open(version.filePath);
    if (!file) throw notFound("File is missing from server.");

    res.attachment(version.fileName || "submission");
    if (file.size != null) res.setHeader("Content-Length", file.size);
    await pipeline(file.stream, res);
}
