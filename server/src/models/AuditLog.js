import mongoose from "mongoose";

const RETENTION_DAYS = 365;

/**
 * Who changed what, and when: written for every administrative change
 * (accounts, roles, departments, courses, enrollments). Append-only.
 */
const auditLogSchema = new mongoose.Schema({
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true, maxlength: 60 },          // e.g. "user.create"
    targetType: { type: String, required: true, maxlength: 40 },      // e.g. "User"
    targetId: { type: mongoose.Schema.Types.ObjectId },
    // Small, non-sensitive summary of the change (never passwords).
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: { type: String, default: "" },
    requestId: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
// MongoDB deletes entries automatically after the retention period.
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_DAYS * 24 * 3600, name: "ttl_createdAt" });

export const AuditLog = mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
