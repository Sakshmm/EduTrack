/**
 * Learning analytics, focus summary and productivity calendar for the
 * signed-in student. All figures come from their own records; day
 * boundaries are UTC.
 */
import mongoose from "mongoose";
import { Assignment } from "../../models/Assignment.js";
import { Submission } from "../../models/Submission.js";
import { FocusSession } from "../../models/FocusSession.js";
import { AttendanceSession } from "../../models/AttendanceSession.js";
import { User } from "../../models/User.js";
import { assignmentFilterFor } from "../../services/access.service.js";
import { attendancePercentage, statusCounters } from "../../services/attendance.service.js";
import { badRequest } from "../../utils/AppError.js";

const DAY = 86_400_000;
const dayKey = date => new Date(date).toISOString().slice(0, 10);
const startOfUtcDay = date => new Date(`${dayKey(date)}T00:00:00.000Z`);
const round = (value, digits = 1) => (value == null ? null : Math.round(value * 10 ** digits) / 10 ** digits);

/** Focus minutes per UTC day between two dates (aggregation pipeline). */
async function focusByDay(studentId, from, to) {
    const rows = await FocusSession.aggregate([
        { $match: { studentId, completedAt: { $gte: from, $lt: to } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$completedAt" } }, minutes: { $sum: "$duration" }, sessions: { $sum: 1 } } }
    ]);
    return new Map(rows.map(row => [row._id, row]));
}

/** Current and best streak of consecutive days with at least one focus session. */
export function streaks(dayKeys, today = dayKey(new Date())) {
    const days = new Set(dayKeys);
    let current = 0;
    // A streak is still "current" if the last session was today or yesterday.
    let cursor = days.has(today) ? new Date(`${today}T00:00:00Z`) : new Date(new Date(`${today}T00:00:00Z`).getTime() - DAY);
    while (days.has(dayKey(cursor))) {
        current++;
        cursor = new Date(cursor.getTime() - DAY);
    }
    let best = 0;
    let run = 0;
    let previous = null;
    for (const key of [...days].sort()) {
        run = previous && new Date(`${key}T00:00:00Z`) - new Date(`${previous}T00:00:00Z`) === DAY ? run + 1 : 1;
        best = Math.max(best, run);
        previous = key;
    }
    return { current, best };
}

function recommendations({ period, previous, missing, gradesByCourse, attendanceTrend, goal }) {
    const tips = [];
    if (missing > 0) tips.push(`You have ${missing} overdue assignment${missing === 1 ? "" : "s"}. Submit them first; late work is usually still accepted.`);
    if (period.studyMinutes < goal * 3) tips.push(`You studied ${period.studyMinutes} minutes this period. Aim for your daily goal of ${goal} minutes on at least 3 days.`);
    if (previous.studyMinutes > 0 && period.studyMinutes < previous.studyMinutes * 0.7) tips.push("Your study time dropped by more than 30% compared with the previous period.");
    const weakest = [...gradesByCourse].filter(row => row.averagePercentage != null).sort((a, b) => a.averagePercentage - b.averagePercentage)[0];
    if (weakest && weakest.averagePercentage < 70) tips.push(`${weakest.code} is your lowest-scoring course (${weakest.averagePercentage}%). Use the Copilot quizzes to revise its topics.`);
    const recentAttendance = attendanceTrend.filter(row => row.percentage != null).at(-1);
    if (recentAttendance && recentAttendance.percentage < 75) tips.push(`Attendance last week was ${recentAttendance.percentage}%. Try not to miss more classes.`);
    if (!tips.length) tips.push("You are on track. Keep the same routine and plan ahead for upcoming deadlines.");
    return tips;
}

/** GET /api/student/analytics?range=week|month */
export async function learningAnalytics(req, res) {
    const studentId = new mongoose.Types.ObjectId(req.user.id);
    const days = req.validatedQuery.range === "month" ? 30 : 7;
    const today = startOfUtcDay(new Date());
    const end = new Date(today.getTime() + DAY);
    const start = new Date(end.getTime() - days * DAY);
    const previousStart = new Date(start.getTime() - days * DAY);
    const eightWeeksAgo = new Date(end.getTime() - 56 * DAY);

    const [user, focus, previousFocus, assignments, submissions] = await Promise.all([
        User.findById(studentId).select("preferences").lean(),
        focusByDay(studentId, start, end),
        focusByDay(studentId, previousStart, start),
        Assignment.find(await assignmentFilterFor(req.user)).select("title dueDate courseId").populate("courseId", "code").lean(),
        Submission.find({ studentId }).select("assignmentId status grade submittedAt").lean()
    ]);
    const goal = user?.preferences?.dailyFocusGoalMinutes ?? 120;

    const studyByDay = [];
    for (let time = start.getTime(); time < end.getTime(); time += DAY) {
        const key = dayKey(time);
        studyByDay.push({ date: key, minutes: focus.get(key)?.minutes ?? 0 });
    }
    const sumMinutes = map => [...map.values()].reduce((sum, row) => sum + row.minutes, 0);

    const submittedIds = new Set(submissions.map(item => String(item.assignmentId)));
    const inPeriod = (date, from, to) => date >= from && date < to;
    const periodStats = (from, to) => {
        const graded = submissions.filter(item => item.grade && inPeriod(new Date(item.grade.gradedAt ?? item.submittedAt), from, to));
        return {
            submissions: submissions.filter(item => inPeriod(new Date(item.submittedAt), from, to)).length,
            averagePercentage: graded.length ? round(graded.reduce((sum, item) => sum + (item.grade.score / item.grade.maxScore) * 100, 0) / graded.length) : null
        };
    };
    const period = { studyMinutes: sumMinutes(focus), activeDays: focus.size, ...periodStats(start, end) };
    const previous = { studyMinutes: sumMinutes(previousFocus), activeDays: previousFocus.size, ...periodStats(previousStart, start) };

    // Completion per week for the last 8 weeks: of the work due that week, how much was submitted.
    const completionTrend = [];
    for (let week = 0; week < 8; week++) {
        const from = new Date(eightWeeksAgo.getTime() + week * 7 * DAY);
        const to = new Date(from.getTime() + 7 * DAY);
        const due = assignments.filter(item => inPeriod(new Date(item.dueDate), from, to) && new Date(item.dueDate) < new Date());
        const done = due.filter(item => submittedIds.has(String(item._id))).length;
        completionTrend.push({ weekOf: dayKey(from), due: due.length, submitted: done, percentage: due.length ? Math.round((done / due.length) * 100) : null });
    }

    const attendanceRows = await AttendanceSession.aggregate([
        { $match: { "records.studentId": studentId, date: { $gte: eightWeeksAgo, $lt: end } } },
        { $unwind: "$records" },
        { $match: { "records.studentId": studentId } },
        { $group: { _id: { $floor: { $divide: [{ $subtract: ["$date", eightWeeksAgo] }, 7 * DAY] } }, ...statusCounters } }
    ]);
    const attendanceByWeek = new Map(attendanceRows.map(row => [row._id, row]));
    const attendanceTrend = Array.from({ length: 8 }, (_, week) => ({
        weekOf: dayKey(new Date(eightWeeksAgo.getTime() + week * 7 * DAY)),
        percentage: attendanceByWeek.has(week) ? attendancePercentage(attendanceByWeek.get(week)) : null
    }));

    const courseOf = new Map(assignments.map(item => [String(item._id), item.courseId?.code ?? "General"]));
    const byCourse = new Map();
    for (const item of submissions.filter(entry => entry.grade)) {
        const code = courseOf.get(String(item.assignmentId)) ?? "General";
        const row = byCourse.get(code) ?? { code, graded: 0, total: 0 };
        row.graded++;
        row.total += (item.grade.score / item.grade.maxScore) * 100;
        byCourse.set(code, row);
    }
    const gradesByCourse = [...byCourse.values()].map(row => ({ code: row.code, graded: row.graded, averagePercentage: round(row.total / row.graded) }))
        .sort((a, b) => a.code.localeCompare(b.code));

    const missing = assignments.filter(item => new Date(item.dueDate) < new Date() && !submittedIds.has(String(item._id))).length;
    const allFocusDays = await FocusSession.distinct("completedAt", { studentId, completedAt: { $gte: new Date(end.getTime() - 400 * DAY) } });

    res.json({
        success: true,
        range: days === 30 ? "month" : "week",
        period: { from: dayKey(start), to: dayKey(today), ...period },
        previous,
        dailyGoalMinutes: goal,
        streak: streaks(allFocusDays.map(dayKey)),
        studyByDay,
        completionTrend,
        attendanceTrend,
        gradesByCourse,
        missing,
        recommendations: recommendations({ period, previous, missing, gradesByCourse, attendanceTrend, goal })
    });
}

/** GET /api/student/calendar?month=YYYY-MM: deadlines, submissions, attendance and focus per day. */
export async function productivityCalendar(req, res) {
    const studentId = new mongoose.Types.ObjectId(req.user.id);
    const month = req.validatedQuery.month ?? new Date().toISOString().slice(0, 7);
    const from = new Date(`${month}-01T00:00:00.000Z`);
    if (Number.isNaN(from.getTime())) throw badRequest("Month must be YYYY-MM.");
    const to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));

    const [assignments, submissions, attendance, focus] = await Promise.all([
        Assignment.find({ ...(await assignmentFilterFor(req.user)), dueDate: { $gte: from, $lt: to } }).select("title dueDate courseId").populate("courseId", "code").lean(),
        Submission.find({ studentId, submittedAt: { $gte: from, $lt: to } }).select("assignmentId status submittedAt").populate("assignmentId", "title").lean(),
        AttendanceSession.find({ "records.studentId": studentId, date: { $gte: from, $lt: to } }).select("date courseId records topic").populate("courseId", "code").lean(),
        focusByDay(studentId, from, to)
    ]);
    const submittedIds = new Set((await Submission.distinct("assignmentId", { studentId })).map(String));

    const days = new Map();
    const dayOf = date => {
        const key = dayKey(date);
        if (!days.has(key)) days.set(key, { date: key, focusMinutes: 0, events: [] });
        return days.get(key);
    };
    for (const item of assignments) {
        dayOf(item.dueDate).events.push({
            type: "deadline", title: item.title, course: item.courseId?.code ?? null, assignmentId: item._id,
            status: submittedIds.has(String(item._id)) ? "submitted" : new Date(item.dueDate) < new Date() ? "missed" : "pending"
        });
    }
    for (const item of submissions) {
        dayOf(item.submittedAt).events.push({ type: "submission", title: item.assignmentId?.title ?? "Assignment", status: item.status });
    }
    for (const session of attendance) {
        const mark = session.records.find(record => String(record.studentId) === req.user.id);
        dayOf(session.date).events.push({ type: "attendance", title: session.courseId?.code ?? "Class", status: mark.status, topic: session.topic });
    }
    for (const [key, row] of focus) dayOf(`${key}T00:00:00Z`).focusMinutes = row.minutes;

    res.json({ success: true, month, days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)) });
}
