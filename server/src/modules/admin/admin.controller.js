import { User } from "../../models/User.js";
import { Department } from "../../models/Department.js";
import { Course } from "../../models/Course.js";
import { Enrollment } from "../../models/Enrollment.js";
import { Assignment } from "../../models/Assignment.js";
import { Submission } from "../../models/Submission.js";
import { AuditLog } from "../../models/AuditLog.js";
import { badRequest, conflict, notFound } from "../../utils/AppError.js";
import { compact } from "../../utils/object.js";
import { escapeRegex, pageMeta, toSkipLimit } from "../../utils/pagination.js";
import { recordAudit } from "../../services/audit.service.js";
import { cacheInfo, remember } from "../../services/cache.service.js";
import { eventLoopExperiment, runtimeSnapshot } from "../../services/runtime.service.js";
import { dbState } from "../../config/db.js";
import mongoose from "mongoose";

async function assertDepartment(departmentId) {
    if (departmentId && !(await Department.exists({ _id: departmentId }))) throw badRequest("Department not found.");
}

export async function listUsers(req, res) {
    const { q, role, departmentId, status, ...paging } = req.validatedQuery;

    const filter = compact({
        role,
        departmentId,
        isActive: status === "active" ? { $ne: false } : status === "inactive" ? false : undefined
    });
    if (q) {
        const pattern = new RegExp(escapeRegex(q), "i");
        filter.$or = [{ name: pattern }, { email: pattern }];
    }

    const { skip, limit } = toSkipLimit(paging);
    const [users, total] = await Promise.all([
        User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("departmentId", "name code"),
        User.countDocuments(filter)
    ]);

    res.json({
        success: true,
        users: users.map(user => ({ ...user.toJSON(), isActive: user.isActive !== false, department: user.departmentId })),
        pagination: pageMeta(paging, total)
    });
}

export async function createUser(req, res) {
    await assertDepartment(req.body.departmentId);

    if (await User.exists({ email: req.body.email })) {
        throw conflict("An account with this email already exists.");
    }

    // The password is hashed by the User model's pre-save middleware.
    const user = await User.create(req.body);
    await recordAudit(req, "user.create", "User", user._id, { email: user.email, role: user.role });

    res.status(201).json({ success: true, message: "Account created.", user });
}

export async function updateUser(req, res) {
    const changes = compact(req.body);
    const isSelf = req.params.id === req.user.id;

    // An admin must not be able to lock themselves (and possibly the whole
    // institution) out by demoting or deactivating their own account.
    if (isSelf && ((changes.role && changes.role !== "admin") || changes.isActive === false)) {
        throw badRequest("You cannot remove your own admin access or deactivate yourself.");
    }
    await assertDepartment(changes.departmentId);

    const user = await User.findById(req.params.id);
    if (!user) throw notFound("User not found.");

    Object.assign(user, changes);
    await user.save(); // runs validation and the password-hashing middleware

    const auditDetails = { fields: Object.keys(changes).map(key => (key === "password" ? "password (reset)" : key)) };
    if (changes.role) auditDetails.role = changes.role;
    if (changes.isActive !== undefined) auditDetails.isActive = changes.isActive;
    await recordAudit(req, "user.update", "User", user._id, auditDetails);

    res.json({ success: true, message: "Account updated.", user });
}

/**
 * Institution-wide numbers for the admin dashboard. Cached briefly
 * (services/cache.service.js): eight counts per page view is the most
 * expensive read in the app, and a few seconds of staleness is fine here.
 */
export async function overview(req, res) {
    res.json(await remember("admin:overview", computeOverview));
}

async function computeOverview() {
    const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);

    const [roleCounts, departments, courses, activeEnrollments, assignments, submissions, submissionsThisWeek, recent] =
        await Promise.all([
            User.aggregate([
                { $group: { _id: "$role", total: { $sum: 1 }, inactive: { $sum: { $cond: [{ $eq: ["$isActive", false] }, 1, 0] } } } }
            ]),
            Department.countDocuments(),
            Course.countDocuments({ isActive: { $ne: false } }),
            Enrollment.countDocuments({ status: "active" }),
            Assignment.countDocuments(),
            Submission.countDocuments(),
            Submission.countDocuments({ submittedAt: { $gte: weekAgo } }),
            AuditLog.find().sort({ createdAt: -1 }).limit(8).populate("actorId", "name").lean()
        ]);

    const users = Object.fromEntries(roleCounts.map(row => [row._id, { total: row.total, inactive: row.inactive }]));

    return {
        success: true,
        overview: {
            users: {
                student: users.student ?? { total: 0, inactive: 0 },
                teacher: users.teacher ?? { total: 0, inactive: 0 },
                admin: users.admin ?? { total: 0, inactive: 0 }
            },
            departments,
            courses,
            activeEnrollments,
            assignments,
            submissions,
            submissionsThisWeek
        },
        recentActivity: recent.map(entry => ({ ...entry, id: entry._id, actorName: entry.actorId?.name || "Deleted user" }))
    };
}

export async function auditLogs(req, res) {
    const { action, ...paging } = req.validatedQuery;
    const filter = action ? { action: new RegExp(`^${escapeRegex(action)}`) } : {};
    const { skip, limit } = toSkipLimit(paging);

    const [entries, total] = await Promise.all([
        AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("actorId", "name email").lean(),
        AuditLog.countDocuments(filter)
    ]);

    res.json({
        success: true,
        logs: entries.map(entry => ({ ...entry, id: entry._id, actorName: entry.actorId?.name || "Deleted user" })),
        pagination: pageMeta(paging, total)
    });
}

/** Admin System Health: Node.js runtime, host, database and cache status. */
export async function system(req, res) {
    const started = performance.now();
    await mongoose.connection.db.admin().ping();
    const databasePingMs = Math.round((performance.now() - started) * 10) / 10;

    res.json({
        success: true,
        runtime: runtimeSnapshot(),
        database: { state: dbState(), pingMs: databasePingMs, name: mongoose.connection.name },
        cache: cacheInfo()
    });
}

/** Run the event-loop ordering experiment and return what actually happened. */
export async function eventLoopDemo(req, res) {
    res.json({ success: true, order: await eventLoopExperiment() });
}
