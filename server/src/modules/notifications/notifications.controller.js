import { Notification } from "../../models/Notification.js";
import { User } from "../../models/User.js";
import { Enrollment } from "../../models/Enrollment.js";
import { notFound } from "../../utils/AppError.js";
import { pageMeta, toSkipLimit } from "../../utils/pagination.js";
import { findManageableCourse } from "../../services/access.service.js";
import { notify } from "../../services/notification.service.js";
import { recordAudit } from "../../services/audit.service.js";
import { runDeadlineReminders } from "../../jobs/deadlineReminders.js";

const present = item => ({ ...item, id: item._id, read: Boolean(item.readAt) });

export async function listNotifications(req, res) {
    const { unread, ...paging } = req.validatedQuery;
    const filter = { userId: req.user.id, ...(unread ? { readAt: null } : {}) };
    const { skip, limit } = toSkipLimit({ page: paging.page ?? 1, limit: paging.limit });

    const [items, total, unreadCount] = await Promise.all([
        Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).select("-dedupeKey").lean(),
        Notification.countDocuments(filter),
        Notification.countDocuments({ userId: req.user.id, readAt: null })
    ]);

    res.json({
        success: true,
        notifications: items.map(present),
        unreadCount,
        pagination: pageMeta({ page: paging.page ?? 1, limit: paging.limit }, total)
    });
}

export async function unreadCount(req, res) {
    res.json({ success: true, unreadCount: await Notification.countDocuments({ userId: req.user.id, readAt: null }) });
}

/** Only the owner can touch a notification; anything else is "not found". */
export async function markRead(req, res) {
    const item = await Notification.findOneAndUpdate(
        { _id: req.params.id, userId: req.user.id },
        { $set: { readAt: new Date() } },
        { returnDocument: "after" }
    ).lean();
    if (!item) throw notFound("Notification not found.");
    res.json({ success: true, notification: present(item) });
}

export async function markAllRead(req, res) {
    const result = await Notification.updateMany({ userId: req.user.id, readAt: null }, { $set: { readAt: new Date() } });
    res.json({ success: true, updated: result.modifiedCount });
}

export async function deleteNotification(req, res) {
    const result = await Notification.deleteOne({ _id: req.params.id, userId: req.user.id });
    if (!result.deletedCount) throw notFound("Notification not found.");
    res.json({ success: true, message: "Notification deleted." });
}

/**
 * Announcements.
 *   admin:   audience "all" | "students" | "teachers", or a courseId
 *   teacher: only a courseId of a course they teach
 */
export async function announce(req, res) {
    const { audience, courseId, title, message } = req.body;
    let recipients;
    let label;

    if (courseId) {
        const course = await findManageableCourse(courseId, req.user);
        recipients = await Enrollment.distinct("studentId", { courseId: course._id, status: "active" });
        label = course.code;
    } else {
        const roleFilter = { all: {}, students: { role: "student" }, teachers: { role: "teacher" } }[audience];
        recipients = await User.distinct("_id", { ...roleFilter, isActive: { $ne: false } });
        label = audience;
    }

    const sent = await notify(recipients, {
        type: "announcement",
        title: courseId ? `${label}: ${title}` : title,
        message
    });
    await recordAudit(req, "announcement.send", courseId ? "Course" : "User", courseId || undefined, { audience: label, recipients: sent });

    res.status(201).json({ success: true, message: `Announcement sent to ${sent} user(s).`, recipients: sent });
}

/** Admin: run the deadline reminder job now (it also runs every 30 minutes). */
export async function runReminders(req, res) {
    res.json({ success: true, ...(await runDeadlineReminders()) });
}
