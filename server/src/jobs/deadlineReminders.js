/**
 * Deadline reminders: every run, find assignments due within the next 24
 * hours and notify each student who can see one and has not submitted yet.
 * A dedupe key makes every reminder go out at most once per student per
 * assignment, however often the job runs or however many server instances
 * run it.
 */
import { Assignment } from "../models/Assignment.js";
import { Submission } from "../models/Submission.js";
import { assignmentAudience } from "../services/access.service.js";
import { notify } from "../services/notification.service.js";
import { logger } from "../utils/logger.js";

const WINDOW_MS = 24 * 3600 * 1000;
const INTERVAL_MS = 30 * 60 * 1000;

export async function runDeadlineReminders(now = new Date()) {
    const due = await Assignment.find({
        dueDate: { $gt: now, $lte: new Date(now.getTime() + WINDOW_MS) }
    }).select("title dueDate courseId teacherId").lean();

    let sent = 0;
    for (const assignment of due) {
        const [audience, submitted] = await Promise.all([
            assignmentAudience(assignment),
            Submission.distinct("studentId", { assignmentId: assignment._id })
        ]);
        const done = new Set(submitted.map(String));
        const pending = audience.filter(id => !done.has(String(id)));

        const hours = Math.max(1, Math.round((new Date(assignment.dueDate) - now) / 3_600_000));
        sent += await notify(pending, {
            type: "deadline.reminder",
            title: `Due in ${hours} hour${hours === 1 ? "" : "s"}: ${assignment.title}`,
            message: "You have not submitted this assignment yet.",
            link: "/student/assignments",
            dedupeKey: userId => `reminder:${assignment._id}:${userId}`
        });
    }
    return { assignmentsChecked: due.length, remindersSent: sent };
}

/** Start the periodic job. Returns a stop function. Timer does not keep the process alive. */
export function startDeadlineReminderJob() {
    const run = () => runDeadlineReminders()
        .then(result => result.remindersSent && logger.info(`Deadline reminders sent: ${result.remindersSent}`))
        .catch(error => logger.error(`Deadline reminder job failed: ${error.message}`));

    const timer = setInterval(run, INTERVAL_MS);
    timer.unref();
    setTimeout(run, 10_000).unref(); // first run shortly after startup
    return () => clearInterval(timer);
}
