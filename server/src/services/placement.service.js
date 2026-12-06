/**
 * Placement readiness (rule-based, fully explainable).
 *
 * Each career role lists the categories it needs, a target level (0–5) and
 * a weight. A category's level is the average of the student's skills in
 * it (0 if none). Readiness per category = min(level / target, 1);
 * overall readiness = Σ(weight × readiness) / Σ(weight) × 100.
 */
export const ROLE_REQUIREMENTS = {
    "Full-Stack Developer": { "Web Development": [4, 3], DSA: [3, 3], DBMS: [3, 2], "System Design": [2, 1], "Computer Networks": [2, 1], "Soft Skills": [3, 1] },
    "Backend Developer": { DSA: [4, 3], DBMS: [4, 3], "Operating Systems": [3, 2], "Computer Networks": [3, 2], "System Design": [3, 2], "Web Development": [3, 1] },
    "Frontend Developer": { "Web Development": [4, 4], DSA: [3, 2], "Soft Skills": [3, 1], "Computer Networks": [2, 1] },
    "Software Engineer (SDE)": { DSA: [4, 4], "Operating Systems": [3, 2], DBMS: [3, 2], "Computer Networks": [3, 2], "System Design": [2, 1], Aptitude: [3, 1], "Soft Skills": [3, 1] }
};

const ADVICE = {
    DSA: "Practise arrays, hashing, two pointers, trees and graphs; aim for 2–3 timed problems a day.",
    "Web Development": "Build and deploy a full-stack project: REST API, authentication, database and a React UI.",
    DBMS: "Revise normalisation, SQL joins, indexing and transactions; design a schema for a real app.",
    "Operating Systems": "Revise processes vs threads, scheduling, deadlocks, memory management and paging.",
    "Computer Networks": "Revise the OSI/TCP-IP layers, HTTP/HTTPS, DNS, TCP vs UDP and what happens when you open a URL.",
    "System Design": "Study caching, load balancing, databases at scale and design a URL shortener or chat app.",
    Aptitude: "Practise quantitative aptitude and logical reasoning sets under time limits.",
    "Soft Skills": "Prepare STAR stories for HR questions and do mock interviews explaining your projects."
};

export const ROLES = Object.keys(ROLE_REQUIREMENTS);

function categoryLevels(skills) {
    const totals = {};
    for (const skill of skills) {
        totals[skill.category] ??= { sum: 0, count: 0 };
        totals[skill.category].sum += skill.level;
        totals[skill.category].count += 1;
    }
    return Object.fromEntries(Object.entries(totals).map(([category, { sum, count }]) => [category, Math.round((sum / count) * 10) / 10]));
}

export function readinessReport(skills, role) {
    const requirements = ROLE_REQUIREMENTS[role] ?? ROLE_REQUIREMENTS["Full-Stack Developer"];
    const levels = categoryLevels(skills);

    let weighted = 0;
    let totalWeight = 0;
    const categories = Object.entries(requirements).map(([category, [target, weight]]) => {
        const level = levels[category] ?? 0;
        const readiness = Math.min(level / target, 1);
        weighted += weight * readiness;
        totalWeight += weight;
        return { category, level, target, weight, readiness: Math.round(readiness * 100), gap: Math.max(0, Math.round((target - level) * 10) / 10) };
    });

    const gaps = categories
        .filter(item => item.gap > 0)
        .sort((a, b) => b.gap * b.weight - a.gap * a.weight)
        .map(item => ({ ...item, advice: ADVICE[item.category] }));

    return {
        role,
        readiness: totalWeight ? Math.round((weighted / totalWeight) * 100) : 0,
        categories,
        gaps,
        method: "Average self-assessed level per category compared with the role's target level, weighted by importance."
    };
}

/** Practice totals for the current week (Monday 00:00 UTC onward) and the last 8 weeks. */
export function practiceProgress(practice, weeklyGoal, now = new Date()) {
    const startOfWeek = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    startOfWeek.setUTCDate(startOfWeek.getUTCDate() - ((startOfWeek.getUTCDay() + 6) % 7));

    const weeks = [];
    for (let i = 7; i >= 0; i--) {
        const start = new Date(startOfWeek.getTime() - i * 7 * 86_400_000);
        const end = new Date(start.getTime() + 7 * 86_400_000);
        const entries = practice.filter(item => item.date >= start && item.date < end);
        weeks.push({
            weekOf: start.toISOString().slice(0, 10),
            problems: entries.reduce((sum, item) => sum + item.problems, 0),
            minutes: entries.reduce((sum, item) => sum + item.minutes, 0)
        });
    }
    const thisWeek = weeks.at(-1);

    return {
        thisWeek: {
            ...thisWeek,
            problemGoal: weeklyGoal.problems,
            minuteGoal: weeklyGoal.minutes,
            problemProgress: weeklyGoal.problems ? Math.min(100, Math.round((thisWeek.problems / weeklyGoal.problems) * 100)) : 0,
            minuteProgress: weeklyGoal.minutes ? Math.min(100, Math.round((thisWeek.minutes / weeklyGoal.minutes) * 100)) : 0
        },
        weeks,
        totalProblems: practice.reduce((sum, item) => sum + item.problems, 0)
    };
}
