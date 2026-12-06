/**
 * Deadline risk scoring and the rule-based study planner.
 *
 * Risk is a deterministic function of the hours left before the deadline
 * (no machine learning involved):
 *   overdue → 100, ≤24h → 90, ≤48h → 70, ≤72h → 50, ≤1 week → 30, else 10
 *   level: High ≥ 70, Medium ≥ 40, otherwise Low
 */
const HOUR = 60 * 60 * 1000;

export function calculateRisk(assignment, submitted, now = new Date()) {
    const hoursLeft = Math.ceil((new Date(assignment.dueDate) - now) / HOUR);

    if (submitted) {
        return { score: 0, level: "Completed", reason: "Assignment has already been submitted.", hoursLeft };
    }

    let score;
    let reason;

    if (hoursLeft < 0) {
        score = 100;
        reason = "The deadline has already passed.";
    } else if (hoursLeft <= 24) {
        score = 90;
        reason = "Deadline is less than 24 hours away.";
    } else if (hoursLeft <= 48) {
        score = 70;
        reason = "Deadline is approaching within 2 days.";
    } else if (hoursLeft <= 72) {
        score = 50;
        reason = "Deadline is approaching within 3 days.";
    } else if (hoursLeft <= 168) {
        score = 30;
        reason = "Assignment is due this week.";
    } else {
        score = 10;
        reason = "There is enough time to complete this assignment.";
    }

    const level = score >= 70 ? "High" : score >= 40 ? "Medium" : "Low";
    return { score, level, reason, hoursLeft };
}

const HOURS_BY_LEVEL = { High: 2, Medium: 1.5, Low: 1 };

/**
 * Greedy plan: highest-risk pending assignments first, each given 2 / 1.5 / 1
 * hours by risk level until the available hours run out.
 */
export function buildStudyPlan(pendingAssignments, availableHours) {
    const ranked = pendingAssignments
        .map(assignment => ({ assignment, risk: calculateRisk(assignment, false) }))
        .sort((a, b) => b.risk.score - a.risk.score);

    const plan = [];
    let remainingHours = availableHours;

    for (const { assignment, risk } of ranked) {
        if (remainingHours <= 0) break;

        const allocated = Math.min(HOURS_BY_LEVEL[risk.level], remainingHours);
        plan.push({
            assignmentId: assignment._id,
            title: assignment.title,
            dueDate: assignment.dueDate,
            riskLevel: risk.level,
            recommendedHours: allocated,
            reason: risk.reason
        });
        remainingHours -= allocated;
    }

    return {
        availableHours,
        plannedHours: availableHours - remainingHours,
        remainingHours,
        plan
    };
}
