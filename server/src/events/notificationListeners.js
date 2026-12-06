/**
 * Domain events → in-app notifications.
 *
 * Who is told what:
 *   course.enrolled      → the enrolled students
 *   assignment.created   → every student who can see the assignment
 *   assignment.updated   → same audience, only when the deadline moved
 *   submission.created   → the assignment's teacher
 *   submission.graded    → the student (grade or feedback)
 *   attendance.recorded  → students marked absent (once per day/course)
 */
import { events } from "./eventBus.js";
import { notify } from "../services/notification.service.js";
import { assignmentAudience } from "../services/access.service.js";
import { Course } from "../models/Course.js";
import { User } from "../models/User.js";

const dateLabel = date => new Date(date).toLocaleString("en-GB", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC"
}) + " UTC";

async function courseCode(courseId) {
    if (!courseId) return "";
    const course = await Course.findById(courseId).select("code").lean();
    return course ? `${course.code}: ` : "";
}

const handlers = {
    "course.enrolled": async ({ course, studentIds }) => {
        await notify(studentIds, {
            type: "course.enrolled",
            title: `You were enrolled in ${course.code}`,
            message: course.title,
            link: "/student/courses"
        });
    },

    "assignment.created": async ({ assignment }) => {
        const prefix = await courseCode(assignment.courseId);
        await notify(await assignmentAudience(assignment), {
            type: "assignment.created",
            title: `${prefix}New assignment: ${assignment.title}`,
            message: `Due ${dateLabel(assignment.dueDate)}.`,
            link: "/student/assignments"
        });
    },

    "assignment.updated": async ({ assignment, dueDateChanged }) => {
        if (!dueDateChanged) return;
        const prefix = await courseCode(assignment.courseId);
        await notify(await assignmentAudience(assignment), {
            type: "assignment.updated",
            title: `${prefix}Deadline changed: ${assignment.title}`,
            message: `New due date: ${dateLabel(assignment.dueDate)}.`,
            link: "/student/assignments"
        });
    },

    "submission.created": async ({ submission, assignment, resubmission }) => {
        const student = await User.findById(submission.studentId).select("name").lean();
        await notify([assignment.teacherId], {
            type: "submission.received",
            title: `${resubmission ? "Updated submission" : "New submission"}: ${assignment.title}`,
            message: `${student?.name || "A student"} submitted${resubmission ? ` version ${submission.attempt}` : ""}.`,
            link: "/teacher/grading"
        });
    },

    "submission.graded": async ({ submission, assignment, kind }) => {
        const graded = kind === "grade" && submission.grade;
        await notify([submission.studentId], {
            type: graded ? "submission.graded" : "submission.feedback",
            title: graded
                ? `Graded: ${assignment.title} (${submission.grade.score}/${submission.grade.maxScore})`
                : `New feedback on ${assignment.title}`,
            message: submission.feedback ? submission.feedback.slice(0, 200) : "",
            link: "/student/assignments"
        });
    },

    "attendance.recorded": async ({ session, course }) => {
        const day = session.date.toISOString().slice(0, 10);
        const absent = session.records.filter(record => record.status === "absent").map(record => record.studentId);
        await notify(absent, {
            type: "attendance.absent",
            title: `Marked absent in ${course.code}`,
            message: `${course.title}, ${day}${session.topic ? ` (${session.topic})` : ""}.`,
            link: "/student/courses",
            dedupeKey: userId => `absent:${course._id}:${day}:${userId}`
        });
    }
};

let registered = false;

/** Attach every listener once (createApp may run several times in tests). */
export function registerNotificationListeners() {
    if (registered) return;
    registered = true;
    for (const [event, handler] of Object.entries(handlers)) events.on(event, handler);
}
