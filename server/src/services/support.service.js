/**
 * Academic support risk (rule-based, every point explained to the teacher).
 *
 *   each overdue assignment not submitted   +20 (max 40)
 *   average grade < 50%  +25   · < 65%  +15
 *   attendance    < 75%  +25   · < 85%  +10
 *   more than 30% of submissions late       +10
 *   nothing submitted in 14 days while work was due in that period  +10
 *
 *   High ≥ 50 · Medium ≥ 25 · otherwise Low
 *
 * Only academic records are used; students' private focus-timer data is not.
 */
const DAY = 86_400_000;

export function supportRisk({ missing, averagePercentage, attendancePercentage, lateRatio, inactive }) {
    let score = 0;
    const reasons = [];

    if (missing > 0) {
        score += Math.min(40, missing * 20);
        reasons.push(`${missing} overdue assignment${missing === 1 ? "" : "s"} not submitted`);
    }
    if (averagePercentage != null && averagePercentage < 50) {
        score += 25;
        reasons.push(`Average grade ${averagePercentage}% (below 50%)`);
    } else if (averagePercentage != null && averagePercentage < 65) {
        score += 15;
        reasons.push(`Average grade ${averagePercentage}% (below 65%)`);
    }
    if (attendancePercentage != null && attendancePercentage < 75) {
        score += 25;
        reasons.push(`Attendance ${attendancePercentage}% (below 75%)`);
    } else if (attendancePercentage != null && attendancePercentage < 85) {
        score += 10;
        reasons.push(`Attendance ${attendancePercentage}% (below 85%)`);
    }
    if (lateRatio > 0.3) {
        score += 10;
        reasons.push(`${Math.round(lateRatio * 100)}% of submissions were late`);
    }
    if (inactive) {
        score += 10;
        reasons.push("No submissions in the last 14 days although work was due");
    }

    return { score: Math.min(score, 100), level: score >= 50 ? "High" : score >= 25 ? "Medium" : "Low", reasons };
}

/**
 * Build one row per student from plain data (no database access), so the
 * rules can be unit-tested.
 */
export function buildSupportRows({ students, assignments, enrollments, submissions, attendance, now = Date.now() }) {
    const coursesByStudent = new Map();
    for (const item of enrollments) {
        const key = String(item.studentId);
        if (!coursesByStudent.has(key)) coursesByStudent.set(key, new Set());
        coursesByStudent.get(key).add(String(item.courseId));
    }
    const submissionsByStudent = new Map();
    for (const item of submissions) {
        const key = String(item.studentId);
        if (!submissionsByStudent.has(key)) submissionsByStudent.set(key, []);
        submissionsByStudent.get(key).push(item);
    }

    return students.map(student => {
        const id = String(student._id);
        const courses = coursesByStudent.get(id) ?? new Set();
        // Visible: assignments of the student's courses, plus course-less ones.
        const visible = assignments.filter(item => !item.courseId || courses.has(String(item.courseId)));
        const mine = submissionsByStudent.get(id) ?? [];
        const submittedIds = new Set(mine.map(item => String(item.assignmentId)));

        const overdue = visible.filter(item => new Date(item.dueDate).getTime() < now);
        const missing = overdue.filter(item => !submittedIds.has(String(item._id))).length;
        const graded = mine.filter(item => item.grade);
        const averagePercentage = graded.length
            ? Math.round(graded.reduce((sum, item) => sum + (item.grade.score / item.grade.maxScore) * 100, 0) / graded.length)
            : null;
        const late = mine.filter(item => item.status === "Late").length;
        const lastSubmission = mine.reduce((latest, item) => (!latest || item.submittedAt > latest ? item.submittedAt : latest), null);
        const dueRecently = overdue.some(item => new Date(item.dueDate).getTime() > now - 14 * DAY);
        const inactive = dueRecently && (!lastSubmission || new Date(lastSubmission).getTime() < now - 14 * DAY);
        const attendancePercentage = attendance.get(id) ?? null;

        return {
            id,
            name: student.name,
            email: student.email,
            courseIds: [...courses],
            expected: overdue.length,
            submitted: mine.length,
            missing,
            averagePercentage,
            attendancePercentage,
            lateCount: late,
            lastSubmission,
            risk: supportRisk({ missing, averagePercentage, attendancePercentage, lateRatio: mine.length ? late / mine.length : 0, inactive })
        };
    }).sort((a, b) => b.risk.score - a.risk.score || a.name.localeCompare(b.name));
}
