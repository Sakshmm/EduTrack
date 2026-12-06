/**
 * Attendance percentage rule (stated once, used everywhere):
 *
 *   attended   = present + late
 *   countable  = all marked sessions − excused
 *   percentage = attended / countable × 100   (null when nothing countable)
 */
export function attendancePercentage({ present = 0, late = 0, absent = 0 }) {
    // Excused sessions are deliberately not part of the denominator.
    const countable = present + late + absent;
    return countable ? Math.round(((present + late) / countable) * 1000) / 10 : null;
}

/** "YYYY-MM-DD" → Date at UTC midnight, or null if not a real date. */
export function parseDay(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export const formatDay = date => date.toISOString().slice(0, 10);

/** Mongo $group fields counting each status (for aggregation pipelines). */
export const statusCounters = {
    present: { $sum: { $cond: [{ $eq: ["$records.status", "present"] }, 1, 0] } },
    late: { $sum: { $cond: [{ $eq: ["$records.status", "late"] }, 1, 0] } },
    absent: { $sum: { $cond: [{ $eq: ["$records.status", "absent"] }, 1, 0] } },
    excused: { $sum: { $cond: [{ $eq: ["$records.status", "excused"] }, 1, 0] } }
};
