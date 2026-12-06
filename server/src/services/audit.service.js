import { AuditLog } from "../models/AuditLog.js";
import { logger } from "../utils/logger.js";

/**
 * Record an administrative action. Never throws: failing to write an audit
 * entry must not undo or fail the action itself, but it is logged loudly.
 */
export async function recordAudit(req, action, targetType, targetId, details = {}) {
    try {
        await AuditLog.create({
            actorId: req.user.id,
            action,
            targetType,
            targetId,
            details,
            ip: req.ip || "",
            requestId: req.id || ""
        });
    } catch (error) {
        logger.error(`Audit log write failed for ${action}: ${error.message}`);
    }
}
