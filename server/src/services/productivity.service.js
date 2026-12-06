/**
 * Focus-session statistics for one student: today, the last 7 days, all
 * time, and a per-day series for the weekly chart. Day boundaries use the
 * server's local timezone.
 */
const sumMinutes = sessions => sessions.reduce((sum, item) => sum + item.duration, 0);

function startOfDay(date) {
    const copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
}

export function summarizeProductivity(sessions, now = new Date()) {
    const today = startOfDay(now);
    const weekStart = startOfDay(now);
    weekStart.setDate(weekStart.getDate() - 6);

    const todaySessions = sessions.filter(item => new Date(item.completedAt) >= today);
    const weeklySessions = sessions.filter(item => new Date(item.completedAt) >= weekStart);

    const totalMinutes = sumMinutes(sessions);
    const todayMinutes = sumMinutes(todaySessions);
    const weeklyMinutes = sumMinutes(weeklySessions);

    const daily = [];
    for (let i = 6; i >= 0; i--) {
        const date = startOfDay(now);
        date.setDate(date.getDate() - i);
        const nextDate = new Date(date);
        nextDate.setDate(nextDate.getDate() + 1);

        daily.push({
            date: date.toISOString().slice(0, 10),
            minutes: sumMinutes(weeklySessions.filter(item => {
                const completed = new Date(item.completedAt);
                return completed >= date && completed < nextDate;
            }))
        });
    }

    return {
        overview: { todayMinutes, weekMinutes: weeklyMinutes, totalMinutes, totalSessions: sessions.length },
        totalSessions: sessions.length,
        totalMinutes,
        todaySessions: todaySessions.length,
        todayMinutes,
        weeklySessions: weeklySessions.length,
        weeklyMinutes,
        averageSessionMinutes: sessions.length ? Math.round(totalMinutes / sessions.length) : 0,
        daily
    };
}
