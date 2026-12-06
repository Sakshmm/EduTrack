import mongoose from "mongoose";
import { AttendanceSession } from "../../models/AttendanceSession.js";
import { Enrollment } from "../../models/Enrollment.js";
import { badRequest, notFound } from "../../utils/AppError.js";
import { findManageableCourse } from "../../services/access.service.js";
import { attendancePercentage, formatDay, parseDay, statusCounters } from "../../services/attendance.service.js";
import { events } from "../../events/eventBus.js";

function requireDay(value) {
    const day = parseDay(value);
    if (!day) throw badRequest("Date must be a real calendar date in YYYY-MM-DD format.");
    return day;
}

function countStatuses(records) {
    const counts = { present: 0, late: 0, absent: 0, excused: 0 };
    for (const record of records) counts[record.status]++;
    return counts;
}

function presentSession(session) {
    const counts = countStatuses(session.records);
    return {
        id: session._id,
        date: formatDay(session.date),
        topic: session.topic,
        marked: session.records.length,
        ...counts,
        percentage: attendancePercentage(counts)
    };
}

/** GET /api/courses/:id/attendance?from&to: sessions with per-day totals. */
export async function listSessions(req, res) {
    const course = await findManageableCourse(req.params.id, req.user);
    const filter = { courseId: course._id };

    const from = req.validatedQuery.from && requireDay(req.validatedQuery.from);
    const to = req.validatedQuery.to && requireDay(req.validatedQuery.to);
    if (from || to) filter.date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };

    const sessions = await AttendanceSession.find(filter).sort({ date: -1 }).limit(366).lean();
    res.json({ success: true, sessions: sessions.map(presentSession) });
}

/**
 * GET /api/courses/:id/attendance/:date: one day's register, merged with the
 * current roster so unmarked students are listed too (status null).
 */
export async function getSession(req, res) {
    const course = await findManageableCourse(req.params.id, req.user);
    const day = requireDay(req.params.date);

    const [session, roster] = await Promise.all([
        AttendanceSession.findOne({ courseId: course._id, date: day }).lean(),
        Enrollment.find({ courseId: course._id, status: "active" }).populate("studentId", "name email").lean()
    ]);

    const marks = new Map((session?.records || []).map(record => [String(record.studentId), record.status]));

    res.json({
        success: true,
        session: {
            date: formatDay(day),
            topic: session?.topic ?? "",
            exists: Boolean(session),
            students: roster
                .filter(item => item.studentId)
                .map(item => ({
                    id: item.studentId._id,
                    name: item.studentId.name,
                    email: item.studentId.email,
                    status: marks.get(String(item.studentId._id)) ?? null
                }))
                .sort((a, b) => a.name.localeCompare(b.name))
        }
    });
}

/** PUT /api/courses/:id/attendance/:date: create or replace a day's register. */
export async function saveSession(req, res) {
    const course = await findManageableCourse(req.params.id, req.user);
    const day = requireDay(req.params.date);

    // "Today" is computed in UTC; one day of tolerance covers users whose
    // local date is already ahead of UTC (e.g. India, UTC+5:30, before 05:30).
    const latestAllowed = parseDay(new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
    if (day > latestAllowed) throw badRequest("Attendance cannot be recorded for a future date.");

    const ids = req.body.records.map(record => record.studentId);
    if (new Set(ids).size !== ids.length) throw badRequest("Each student can only be marked once per session.");

    const enrolled = await Enrollment.countDocuments({ courseId: course._id, status: "active", studentId: { $in: ids } });
    if (enrolled !== ids.length) throw badRequest("Every student must be actively enrolled in this course.");

    const session = await AttendanceSession.findOneAndUpdate(
        { courseId: course._id, date: day },
        { topic: req.body.topic, records: req.body.records, takenBy: req.user.id },
        { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
    );

    events.emit("attendance.recorded", { session, course });
    res.json({ success: true, message: "Attendance saved.", session: presentSession(session) });
}

export async function deleteSession(req, res) {
    const course = await findManageableCourse(req.params.id, req.user);
    const day = requireDay(req.params.date);
    const result = await AttendanceSession.deleteOne({ courseId: course._id, date: day });
    if (!result.deletedCount) throw notFound("No attendance recorded for that date.");
    res.json({ success: true, message: "Attendance session deleted." });
}

/** GET /api/courses/:id/attendance/summary: per-student totals for the course. */
export async function courseSummary(req, res) {
    const course = await findManageableCourse(req.params.id, req.user);

    const [rows, roster, sessionCount] = await Promise.all([
        AttendanceSession.aggregate([
            { $match: { courseId: course._id } },
            { $unwind: "$records" },
            { $group: { _id: "$records.studentId", ...statusCounters } }
        ]),
        Enrollment.find({ courseId: course._id, status: "active" }).populate("studentId", "name email").lean(),
        AttendanceSession.countDocuments({ courseId: course._id })
    ]);
    const byStudent = new Map(rows.map(row => [String(row._id), row]));

    res.json({
        success: true,
        sessionCount,
        students: roster
            .filter(item => item.studentId)
            .map(item => {
                const counts = byStudent.get(String(item.studentId._id)) ?? { present: 0, late: 0, absent: 0, excused: 0 };
                const { present, late, absent, excused } = counts;
                return {
                    id: item.studentId._id,
                    name: item.studentId.name,
                    email: item.studentId.email,
                    present, late, absent, excused,
                    percentage: attendancePercentage(counts)
                };
            })
            .sort((a, b) => (a.percentage ?? 101) - (b.percentage ?? 101))
    });
}

/** GET /api/student/attendance: the signed-in student's attendance per course. */
export async function myAttendance(req, res) {
    const studentId = new mongoose.Types.ObjectId(req.user.id);

    const perCourse = await AttendanceSession.aggregate([
        { $match: { "records.studentId": studentId } },
        { $unwind: "$records" },
        { $match: { "records.studentId": studentId } },
        {
            $group: {
                _id: "$courseId",
                ...statusCounters,
                lastSession: { $max: "$date" }
            }
        },
        { $lookup: { from: "courses", localField: "_id", foreignField: "_id", as: "course" } },
        { $unwind: "$course" },
        { $sort: { "course.code": 1 } }
    ]);

    const courses = perCourse.map(row => ({
        course: { id: row._id, code: row.course.code, title: row.course.title },
        present: row.present,
        late: row.late,
        absent: row.absent,
        excused: row.excused,
        percentage: attendancePercentage(row),
        lastSession: row.lastSession ? formatDay(row.lastSession) : null
    }));

    const totals = courses.reduce((sum, row) => ({
        present: sum.present + row.present,
        late: sum.late + row.late,
        absent: sum.absent + row.absent,
        excused: sum.excused + row.excused
    }), { present: 0, late: 0, absent: 0, excused: 0 });

    res.json({ success: true, overall: { ...totals, percentage: attendancePercentage(totals) }, courses });
}
