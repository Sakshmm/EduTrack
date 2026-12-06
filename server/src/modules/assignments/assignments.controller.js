import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { Assignment } from "../../models/Assignment.js";
import { Course } from "../../models/Course.js";
import { Submission } from "../../models/Submission.js";
import { badRequest, conflict, forbidden } from "../../utils/AppError.js";
import { compact } from "../../utils/object.js";
import { escapeRegex, pageMeta, toSkipLimit } from "../../utils/pagination.js";
import { assignmentFilterFor } from "../../services/access.service.js";
import { findManageableAssignment, findVisibleAssignment } from "../../services/assignmentAccess.service.js";
import { extractFileText } from "../../services/fileText.service.js";
import { removeFile, storage } from "../../services/storage.service.js";
import { compareSubmissions } from "../../services/similarity.service.js";
import { presentSubmission } from "../submissions/submissions.presenter.js";
import { events } from "../../events/eventBus.js";

/** Flatten an assignment for responses: keeps `courseId` an id, adds `course`. */
function present(assignment) {
    const plain = typeof assignment.toJSON === "function" ? assignment.toJSON() : assignment;
    const course = plain.courseId && typeof plain.courseId === "object" && plain.courseId.code
        ? { id: plain.courseId._id, code: plain.courseId.code, title: plain.courseId.title }
        : null;
    return {
        ...plain,
        id: plain._id,
        courseId: course ? course.id : plain.courseId ?? null,
        course,
        isOverdue: new Date(plain.dueDate).getTime() < Date.now()
    };
}

async function assertTeachesCourse(courseId, user) {
    if (!courseId || user.role === "admin") return;
    if (!(await Course.isTaughtBy(courseId, user.id))) {
        throw forbidden("You can only create assignments for courses you teach.");
    }
}

function submissionStatusFor(assignment) {
    const late = new Date() > new Date(assignment.dueDate);
    if (late && assignment.allowLateSubmissions === false) {
        throw badRequest("The deadline has passed and this assignment does not accept late submissions.");
    }
    return late ? "Late" : "Submitted";
}

async function ensureNotSubmitted(assignmentId, studentId) {
    const existing = await Submission.exists({ assignmentId, studentId });
    if (existing) throw badRequest("You have already submitted this assignment.");
}

/* ---------------- CRUD ---------------- */

export async function listAssignments(req, res) {
    const { q, courseId, when, sort, page, limit } = req.validatedQuery;

    const filter = { ...(await assignmentFilterFor(req.user)) };
    const and = [];
    if (courseId) and.push({ courseId });
    if (when === "upcoming") and.push({ dueDate: { $gte: new Date() } });
    if (when === "overdue") and.push({ dueDate: { $lt: new Date() } });
    if (q) {
        const pattern = new RegExp(escapeRegex(q), "i");
        and.push({ $or: [{ title: pattern }, { description: pattern }] });
    }
    if (and.length) filter.$and = and;

    const sortSpec = { dueDate: { dueDate: 1 }, "-dueDate": { dueDate: -1 }, "-createdAt": { createdAt: -1 } }[sort];
    let query = Assignment.find(filter).sort(sortSpec).populate("courseId", "code title");

    // Without ?page the full list is returned (the original dashboards expect that).
    if (page) {
        const { skip } = toSkipLimit({ page, limit });
        query = query.skip(skip).limit(limit);
    }

    const [assignments, total] = await Promise.all([
        query,
        page ? Assignment.countDocuments(filter) : null
    ]);

    res.json({
        success: true,
        assignments: assignments.map(present),
        ...(page ? { pagination: pageMeta({ page, limit }, total) } : {})
    });
}

export async function getAssignment(req, res) {
    const assignment = await findVisibleAssignment(req.params.id, req.user);
    await assignment.populate([
        { path: "courseId", select: "code title" },
        { path: "teacherId", select: "name email" }
    ]);

    const body = { ...present(assignment), teacher: assignment.teacherId ? { id: assignment.teacherId._id, name: assignment.teacherId.name } : null };
    body.teacherId = assignment.teacherId?._id;

    if (req.user.role === "student") {
        const mine = await Submission.findOne({ assignmentId: assignment._id, studentId: req.user.id });
        body.mySubmission = mine ? presentSubmission(mine) : null;
    } else {
        body.submissionCount = await Submission.countDocuments({ assignmentId: assignment._id });
    }

    res.json({ success: true, assignment: body });
}

export async function createAssignment(req, res) {
    await assertTeachesCourse(req.body.courseId, req.user);

    const assignment = await Assignment.create({ ...req.body, teacherId: req.user.id });
    events.emit("assignment.created", { assignment });

    res.status(201).json({ success: true, message: "Assignment created successfully.", assignment: present(assignment) });
}

export async function updateAssignment(req, res) {
    const assignment = await findManageableAssignment(req.params.id, req.user);
    const changes = compact(req.body);
    const submissionCount = await Submission.countDocuments({ assignmentId: assignment._id });

    if ("courseId" in changes && String(changes.courseId) !== String(assignment.courseId)) {
        if (submissionCount) throw conflict("Students have already submitted work, so the course cannot be changed.");
        await assertTeachesCourse(changes.courseId, req.user);
    }

    if (changes.maxMarks !== undefined) {
        const highest = await Submission.findOne({ assignmentId: assignment._id, grade: { $exists: true } })
            .sort({ "grade.score": -1 }).select("grade.score").lean();
        if (highest && highest.grade.score > changes.maxMarks) {
            throw conflict(`A student already has ${highest.grade.score} marks; maximum marks cannot be lower than that.`);
        }
    }

    const previousDue = assignment.dueDate;
    assignment.set(changes);
    await assignment.save();

    events.emit("assignment.updated", {
        assignment,
        changes: Object.keys(changes),
        dueDateChanged: changes.dueDate !== undefined && previousDue.getTime() !== assignment.dueDate.getTime()
    });

    res.json({ success: true, message: "Assignment updated.", assignment: present(assignment) });
}

/**
 * Deleting an assignment would orphan students' work and grades, so it is
 * only allowed while nobody has submitted.
 */
export async function deleteAssignment(req, res) {
    const assignment = await findManageableAssignment(req.params.id, req.user);
    if (await Submission.exists({ assignmentId: assignment._id })) {
        throw conflict("Students have already submitted this assignment, so it cannot be deleted.");
    }
    await assignment.deleteOne();
    res.json({ success: true, message: "Assignment deleted." });
}

/* ---------------- Student submission ---------------- */

/** Mark an assignment as submitted without a file. */
export async function submitAssignment(req, res) {
    const assignment = await findVisibleAssignment(req.params.id, req.user);
    await ensureNotSubmitted(assignment._id, req.user.id);

    const submission = await Submission.create({
        assignmentId: assignment._id,
        studentId: req.user.id,
        status: submissionStatusFor(assignment)
    });
    events.emit("submission.created", { submission, assignment });

    res.status(201).json({ success: true, message: "Assignment submitted successfully.", submission: presentSubmission(submission) });
}

/** Submit with a file. Any early exit deletes the already-saved upload. */
export async function uploadSubmission(req, res) {
    const file = req.file;
    let storedKey = null;

    try {
        const assignment = await findVisibleAssignment(req.params.id, req.user);
        if (!file) throw badRequest("Please select a file.");

        await ensureNotSubmitted(assignment._id, req.user.id);
        const status = submissionStatusFor(assignment);

        // Extract text while the file is still local, then hand it to storage.
        const extractedText = await extractFileText(file.path);
        storedKey = await storage.persist(file.path);

        const submission = await Submission.create({
            assignmentId: assignment._id,
            studentId: req.user.id,
            status,
            fileName: path.basename(file.originalname),
            filePath: storedKey,
            extractedText
        });
        events.emit("submission.created", { submission, assignment });

        res.status(201).json({ success: true, message: "File uploaded successfully.", submission: presentSubmission(submission) });
    } catch (error) {
        if (file) await removeFile(file.path);
        if (storedKey) await storage.remove(storedKey).catch(() => {});
        throw error;
    }
}

/* ---------------- Teacher views ---------------- */

export async function listAssignmentSubmissions(req, res) {
    const assignment = await findManageableAssignment(req.params.id, req.user);

    const submissions = await Submission.find({ assignmentId: assignment._id })
        .select("-extractedText")
        .sort({ submittedAt: 1 })
        .populate("studentId", "name email");

    res.json({
        success: true,
        assignment: { id: assignment._id, title: assignment.title, maxMarks: assignment.maxMarks, dueDate: assignment.dueDate },
        // Flattened shape: the original teacher dashboard reads studentName/studentEmail.
        submissions: submissions.map(item => ({
            ...presentSubmission(item),
            studentId: item.studentId?._id,
            studentName: item.studentId?.name || "Student",
            studentEmail: item.studentId?.email || ""
        }))
    });
}

/** Quote a value for CSV (RFC 4180) and neutralise spreadsheet formulas. */
function csvField(value) {
    let text = value == null ? "" : String(value);
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * GET /api/assignments/:id/grades.csv: streamed grade export.
 * A MongoDB cursor feeds an async generator, Readable.from turns it into a
 * stream, and stream.pipeline writes it to the response with backpressure,
 * so memory stays flat however many submissions there are.
 */
export async function exportGradesCsv(req, res) {
    const assignment = await findManageableAssignment(req.params.id, req.user);
    const cursor = Submission.find({ assignmentId: assignment._id })
        .select("studentId status submittedAt attempt grade feedback")
        .populate("studentId", "name email")
        .sort({ submittedAt: 1 })
        .cursor();

    async function* rows() {
        yield ["Student", "Email", "Status", "Submitted at", "Attempt", "Score", "Max score", "Percentage", "Feedback"].join(",") + "\n";
        for await (const item of cursor) {
            const grade = item.grade;
            yield [
                item.studentId?.name, item.studentId?.email, item.status, item.submittedAt?.toISOString(), item.attempt ?? 1,
                grade?.score ?? "", grade?.maxScore ?? assignment.maxMarks, grade ? Math.round((grade.score / grade.maxScore) * 1000) / 10 : "",
                item.feedback
            ].map(csvField).join(",") + "\n";
        }
    }

    const safeName = assignment.title.replace(/[^\w-]+/g, "_").slice(0, 60) || "assignment";
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}-grades.csv"`);
    await pipeline(Readable.from(rows()), res);
}

export async function checkSimilarity(req, res) {
    const assignment = await findManageableAssignment(req.params.id, req.user);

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
