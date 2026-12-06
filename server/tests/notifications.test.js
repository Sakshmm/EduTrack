import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createCourseWith, createUser, login, startTestServer, stopTestServer } from "./helpers/harness.js";
import { Notification } from "../src/models/Notification.js";
import { runDeadlineReminders } from "../src/jobs/deadlineReminders.js";

const inHours = hours => new Date(Date.now() + hours * 3_600_000).toISOString();
const today = () => new Date().toISOString().slice(0, 10);

/** Listeners run after the response; poll until the expected rows exist. */
async function eventually(check, timeoutMs = 3000) {
    const started = Date.now();
    for (;;) {
        const result = await check();
        if (result) return result;
        if (Date.now() - started > timeoutMs) throw new Error("Condition not met in time");
        await new Promise(resolve => setTimeout(resolve, 25));
    }
}

const inbox = (user, type) => Notification.find({ userId: user._id, ...(type ? { type } : {}) }).lean();

let admin, teacher, otherTeacher, s1, s2, outsider;
let asAdmin, asTeacher, asOtherTeacher, asS1, asS2;
let course;

before(async () => {
    await startTestServer();
    [admin, teacher, otherTeacher, s1, s2, outsider] = await Promise.all([
        createUser("admin"), createUser("teacher"), createUser("teacher"),
        createUser("student"), createUser("student"), createUser("student")
    ]);
    ({ course } = await createCourseWith({ teacher, students: [s1] }));
    [asAdmin, asTeacher, asOtherTeacher, asS1, asS2] = await Promise.all(
        [admin, teacher, otherTeacher, s1, s2].map(login)
    );
});

after(stopTestServer);

describe("Event-driven notifications", () => {
    let assignment;

    it("enrollment notifies the student", async () => {
        await asTeacher.post(`/api/courses/${course._id}/enrollments`).send({ studentIds: [String(s2._id)] });
        const [item] = await eventually(async () => (await inbox(s2, "course.enrolled")).length && inbox(s2, "course.enrolled"));
        assert.match(item.title, new RegExp(course.code));
    });

    it("a new assignment notifies exactly its audience", async () => {
        const res = await asTeacher.post("/api/assignments")
            .send({ title: "Buffers quiz", dueDate: inHours(48), courseId: String(course._id) });
        assignment = res.body.assignment;

        await eventually(async () => (await inbox(s2, "assignment.created")).length === 1);
        assert.equal((await inbox(s1, "assignment.created")).length, 1);
        assert.equal((await inbox(outsider, "assignment.created")).length, 0);
    });

    it("a deadline change notifies; other edits do not", async () => {
        await asTeacher.patch(`/api/assignments/${assignment.id}`).send({ description: "typo fix" });
        await asTeacher.patch(`/api/assignments/${assignment.id}`).send({ dueDate: inHours(20) });
        await eventually(async () => (await inbox(s1, "assignment.updated")).length === 1);
        await new Promise(resolve => setTimeout(resolve, 100));
        assert.equal((await inbox(s1, "assignment.updated")).length, 1);
    });

    it("a submission notifies the teacher; grading notifies the student", async () => {
        const res = await asS1.post(`/api/assignments/${assignment.id}/upload`)
            .attach("assignmentFile", Buffer.from("answers"), "quiz.txt");
        await eventually(async () => (await inbox(teacher, "submission.received")).length === 1);

        await asTeacher.patch(`/api/submissions/${res.body.submission.id}/grade`).send({ score: 9, feedback: "Nice" });
        const [graded] = await eventually(async () => {
            const items = await inbox(s1, "submission.graded");
            return items.length && items;
        });
        assert.match(graded.title, /9\/100/);
    });

    it("absences notify once per course per day, even if the register is re-saved", async () => {
        const body = { records: [{ studentId: String(s1._id), status: "present" }, { studentId: String(s2._id), status: "absent" }] };
        await asTeacher.put(`/api/courses/${course._id}/attendance/${today()}`).send(body);
        await asTeacher.put(`/api/courses/${course._id}/attendance/${today()}`).send(body);
        await eventually(async () => (await inbox(s2, "attendance.absent")).length === 1);
        await new Promise(resolve => setTimeout(resolve, 100));
        assert.equal((await inbox(s2, "attendance.absent")).length, 1);
        assert.equal((await inbox(s1, "attendance.absent")).length, 0);
    });

    it("deadline reminders go to pending students only, once", async () => {
        // s1 submitted; s2 has not. The assignment is due within 24h.
        const first = await runDeadlineReminders();
        assert.equal(first.remindersSent, 1);
        assert.equal((await inbox(s2, "deadline.reminder")).length, 1);
        assert.equal((await inbox(s1, "deadline.reminder")).length, 0);

        const second = await runDeadlineReminders();
        assert.equal(second.remindersSent, 0);
    });
});

describe("Notification inbox API", () => {
    it("lists newest first with unread count and pagination", async () => {
        const res = await asS2.get("/api/notifications?limit=2");
        assert.equal(res.status, 200);
        assert.equal(res.body.notifications.length, 2);
        assert.ok(res.body.unreadCount >= 3);
        assert.ok(res.body.pagination.total >= 3);
        assert.ok(new Date(res.body.notifications[0].createdAt) >= new Date(res.body.notifications[1].createdAt));
        assert.equal("dedupeKey" in res.body.notifications[0], false);
    });

    it("users can only read or delete their own notifications", async () => {
        const [theirs] = await inbox(s1);
        assert.equal((await asS2.patch(`/api/notifications/${theirs._id}/read`)).status, 404);
        assert.equal((await asS2.delete(`/api/notifications/${theirs._id}`)).status, 404);

        const res = await asS1.patch(`/api/notifications/${theirs._id}/read`);
        assert.equal(res.body.notification.read, true);
        assert.equal((await asS1.delete(`/api/notifications/${theirs._id}`)).status, 200);
    });

    it("mark all as read", async () => {
        await asS2.patch("/api/notifications/read-all");
        assert.equal((await asS2.get("/api/notifications/unread-count")).body.unreadCount, 0);
        assert.equal((await asS2.get("/api/notifications?unread=true")).body.notifications.length, 0);
    });
});

describe("Announcements", () => {
    it("admins can announce to a role", async () => {
        const res = await asAdmin.post("/api/notifications/announcements")
            .send({ audience: "teachers", title: "Exam schedule published" });
        assert.equal(res.status, 201);
        assert.equal(res.body.recipients, 2);
        assert.equal((await inbox(teacher, "announcement")).length, 1);
    });

    it("teachers can only announce to their own courses", async () => {
        assert.equal((await asTeacher.post("/api/notifications/announcements")
            .send({ audience: "all", title: "Hello everyone" })).status, 403);
        assert.equal((await asOtherTeacher.post("/api/notifications/announcements")
            .send({ courseId: String(course._id), title: "Not my course" })).status, 404);

        const res = await asTeacher.post("/api/notifications/announcements")
            .send({ courseId: String(course._id), title: "Lab moved to room 4" });
        assert.equal(res.body.recipients, 2);
        assert.equal((await asS1.post("/api/notifications/announcements")
            .send({ courseId: String(course._id), title: "Party" })).status, 403);
    });

    it("validates the audience", async () => {
        assert.equal((await asAdmin.post("/api/notifications/announcements").send({ title: "No audience" })).status, 400);
        assert.equal((await asAdmin.post("/api/notifications/announcements")
            .send({ audience: "all", courseId: String(course._id), title: "Both" })).status, 400);
    });

    it("only admins can trigger the reminder job over HTTP", async () => {
        assert.equal((await asTeacher.post("/api/notifications/jobs/deadline-reminders")).status, 403);
        assert.equal((await asAdmin.post("/api/notifications/jobs/deadline-reminders")).status, 200);
    });
});
