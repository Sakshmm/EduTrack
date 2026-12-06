/**
 * Loading assignments with authorization applied.
 *
 * Both helpers answer 404 (not 403) for assignments the user may not see or
 * manage, so ids belonging to other courses cannot be confirmed by probing.
 */
import { Assignment } from "../models/Assignment.js";
import { notFound } from "../utils/AppError.js";
import { assignmentFilterFor } from "./access.service.js";

/** An assignment the user may view (student: enrolled; teacher: own; admin: any). */
export async function findVisibleAssignment(id, user) {
    const assignment = await Assignment.findOne({ _id: id, ...(await assignmentFilterFor(user)) });
    if (!assignment) throw notFound("Assignment not found.");
    return assignment;
}

/** An assignment the user may change: its own teacher, or an admin. */
export async function findManageableAssignment(id, user) {
    const filter = user.role === "admin" ? { _id: id } : { _id: id, teacherId: user.id };
    const assignment = user.role === "student" ? null : await Assignment.findOne(filter);
    if (!assignment) throw notFound("Assignment not found.");
    return assignment;
}
