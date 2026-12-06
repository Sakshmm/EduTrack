import { Assignment } from "../../models/Assignment.js";
import { Submission } from "../../models/Submission.js";
import { FocusSession } from "../../models/FocusSession.js";
import { calculateRisk, buildStudyPlan } from "../../services/deadline.service.js";
import { summarizeProductivity } from "../../services/productivity.service.js";
import { assignmentFilterFor } from "../../services/access.service.js";

/** Ids (as strings) of every assignment the student has submitted. */
async function submittedAssignmentIds(studentId) {
    const ids = await Submission.distinct("assignmentId", { studentId });
    return new Set(ids.map(String));
}

/** Only the assignments of the student's own courses. */
async function visibleAssignments(user) {
    return Assignment.find(await assignmentFilterFor(user)).sort({ dueDate: 1 }).lean();
}

export async function deadlineRisks(req, res) {
    const [assignments, submittedIds] = await Promise.all([
        visibleAssignments(req.user),
        submittedAssignmentIds(req.user.id)
    ]);

    const risks = assignments.map(assignment => {
        const submitted = submittedIds.has(String(assignment._id));
        return {
            assignmentId: assignment._id,
            title: assignment.title,
            dueDate: assignment.dueDate,
            submitted,
            ...calculateRisk(assignment, submitted)
        };
    });

    res.json({ success: true, risks });
}

export async function studyPlan(req, res) {
    const [assignments, submittedIds] = await Promise.all([
        visibleAssignments(req.user),
        submittedAssignmentIds(req.user.id)
    ]);

    const pending = assignments.filter(item => !submittedIds.has(String(item._id)));
    res.json({ success: true, ...buildStudyPlan(pending, req.body.availableHours) });
}

export async function saveFocusSession(req, res) {
    const session = await FocusSession.create({ studentId: req.user.id, duration: req.body.duration });
    res.status(201).json({ success: true, message: "Focus session saved successfully.", session });
}

export async function productivity(req, res) {
    const sessions = await FocusSession.find({ studentId: req.user.id })
        .sort({ completedAt: -1 })
        .select("duration completedAt")
        .lean();

    res.json({ success: true, ...summarizeProductivity(sessions) });
}
