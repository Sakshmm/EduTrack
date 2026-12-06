import mongoose from "mongoose";

export const NOTIFICATION_TYPES = Object.freeze([
    "assignment.created",
    "assignment.updated",
    "submission.received",
    "submission.graded",
    "submission.feedback",
    "course.enrolled",
    "deadline.reminder",
    "attendance.absent",
    "announcement"
]);

const RETENTION_DAYS = 90;

/**
 * One notification for one user. A separate collection (not embedded in
 * User) because it grows without bound and is paged through.
 */
const notificationSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, default: "", maxlength: 1000 },
    // In-app path to open, e.g. "/student/assignments".
    link: { type: String, default: "", maxlength: 300 },
    readAt: { type: Date, default: null },
    // Prevents duplicates for things that must be sent once
    // (e.g. one deadline reminder per student per assignment).
    dedupeKey: { type: String },
    createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

// Inbox: newest first, optionally unread only.
notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index(
    { dedupeKey: 1 },
    { unique: true, partialFilterExpression: { dedupeKey: { $type: "string" } } }
);
// Old notifications are removed automatically.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_DAYS * 24 * 3600 });

export const Notification = mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
