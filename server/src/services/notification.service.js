import { Notification } from "../models/Notification.js";

/**
 * Send the same notification to many users in one insert.
 *
 * `dedupeKey` may be a function of the user id; rows whose key already
 * exists are skipped silently (unordered insert + duplicate-key errors
 * ignored), which makes repeated sends (reminder job runs, attendance
 * re-saves) idempotent. Returns the number actually created.
 */
export async function notify(userIds, { type, title, message = "", link = "", dedupeKey }) {
    const unique = [...new Set((userIds || []).map(String))];
    if (!unique.length) return 0;

    const docs = unique.map(userId => ({
        userId,
        type,
        title: title.slice(0, 160),
        message: message.slice(0, 1000),
        link,
        ...(dedupeKey ? { dedupeKey: typeof dedupeKey === "function" ? dedupeKey(userId) : `${dedupeKey}:${userId}` } : {})
    }));

    try {
        const created = await Notification.insertMany(docs, { ordered: false });
        return created.length;
    } catch (error) {
        // Some (or all) rows were duplicates: count the ones that went in.
        if (error?.code === 11000 || error?.writeErrors?.every(item => item.code === 11000)) {
            return error.insertedDocs?.length ?? error.result?.insertedCount ?? 0;
        }
        throw error;
    }
}
