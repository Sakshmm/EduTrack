import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { anonymous, createCourseWith, createUser, login, PASSWORD, startTestServer, stopTestServer } from "./helpers/harness.js";
import { supportRisk } from "../src/services/support.service.js";
import { streaks } from "../src/modules/student/analytics.controller.js";
import { Notification } from "../src/models/Notification.js";

const DAY = 86_400_000;
const daysFromNow = days => new Date(Date.now() + days * DAY).toISOString();
const dayKey = days => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

let teacher, otherTeacher, good, struggling, outsider;
let asTeacher, asOtherTeacher, asGood, asStruggling, asOutsider;
let course;

before(async () => {
    await startTestServer();
    [teacher, otherTeacher, good, struggling, outsider] = await Promise.all([
        createUser("teacher"), createUser("teacher"), createUser("student"), createUser("student"), createUser("student")
    ]);
    ({ course } = await createCourseWith({ teacher, students: [good, struggling], code: "AC101" }));
    [asTeacher, asOtherTeacher, asGood, asStruggling, asOutsider] = await Promise.all(
        [teacher, otherTeacher, good, struggling, outsider].map(login)
    );

    // Two past assignments: the good student submits both (graded well), the struggling one submits nothing.
    for (const [title, days] of [["Past lab", -3], ["Older lab", -10]]) {
        const res = await asTeacher.post("/api/assignments").send({ title, dueDate: daysFromNow(days), courseId: String(course._id) });
        const upload = await asGood.post(`/api/assignments/${res.body.assignment.id}/upload`).attach("assignmentFile", Buffer.from("work"), "w.txt");
        await asTeacher.patch(`/api/submissions/${upload.body.submission.id}/grade`).send({ score: 90 });
    }
    // Attendance: good present twice, struggling absent twice.
    for (const days of [-2, -1]) {
        await asTeacher.put(`/api/courses/${course._id}/attendance/${dayKey(days)}`).send({
            records: [{ studentId: String(good._id), status: "present" }, { studentId: String(struggling._id), status: "absent" }]
        });
    }
});

after(stopTestServer);

describe("Teacher support dashboard", () => {
    it("risk rules are explainable (unit)", () => {
        const risk = supportRisk({ missing: 2, averagePercentage: 45, attendancePercentage: 70, lateRatio: 0.5, inactive: true });
        assert.equal(risk.score, 100);
        assert.equal(risk.level, "High");
        assert.equal(risk.reasons.length, 5);
        assert.equal(supportRisk({ missing: 0, averagePercentage: 92, attendancePercentage: 100, lateRatio: 0, inactive: false }).level, "Low");
    });

    it("ranks the struggling student first with reasons", async () => {
        const res = await asTeacher.get("/api/teacher/support");
        assert.equal(res.status, 200);
        const [first, second] = res.body.students;
        assert.equal(first.email, struggling.email);
        assert.equal(first.missing, 2);
        assert.equal(first.attendancePercentage, 0);
        assert.equal(first.risk.level, "High");
        assert.ok(first.risk.reasons.some(reason => /overdue/.test(reason)));
        assert.equal(second.risk.level, "Low");
        assert.equal(second.averagePercentage, 90);
        assert.deepEqual(res.body.summary, { students: 2, high: 1, medium: 0, low: 1 });
        assert.deepEqual(first.courses, ["AC101"]);
    });

    it("is limited to the teacher's own students", async () => {
        assert.equal((await asOtherTeacher.get("/api/teacher/support")).body.students.length, 0);
        assert.equal((await asGood.get("/api/teacher/support")).status, 403);
        assert.equal((await asOtherTeacher.post(`/api/teacher/support/${struggling._id}/message`).send({ message: "Hello there" })).status, 404);
    });

    it("sends a support message as a notification", async () => {
        const res = await asTeacher.post(`/api/teacher/support/${struggling._id}/message`).send({ message: "Let's meet after class to catch up." });
        assert.equal(res.status, 201);
        const note = await Notification.findOne({ userId: struggling._id, title: new RegExp(`Message from ${teacher.name}`) });
        assert.equal(note.message, "Let's meet after class to catch up.");
    });
});

describe("Learning analytics, calendar and streaks", () => {
    it("streaks count consecutive days (unit)", () => {
        assert.deepEqual(streaks(["2026-12-04", "2026-12-05", "2026-12-06", "2026-12-01"], "2026-12-06"), { current: 3, best: 3 });
        assert.deepEqual(streaks(["2026-12-04", "2026-12-05"], "2026-12-06"), { current: 2, best: 2 }, "yesterday keeps the streak alive");
        assert.deepEqual(streaks(["2026-12-01"], "2026-12-06"), { current: 0, best: 1 });
    });

    it("reports study time, trends, grades by course and recommendations", async () => {
        const db = mongoose.connection.db;
        await db.collection("focussessions").insertMany([0, -1, -2, -9].map(days => ({
            studentId: good._id, duration: 30, completedAt: new Date(Date.now() + days * DAY)
        })));

        const week = await asGood.get("/api/student/analytics?range=week");
        assert.equal(week.status, 200);
        assert.equal(week.body.studyByDay.length, 7);
        assert.equal(week.body.period.studyMinutes, 90);
        assert.equal(week.body.previous.studyMinutes, 30);
        assert.equal(week.body.streak.current, 3);
        assert.deepEqual(week.body.gradesByCourse, [{ code: "AC101", graded: 2, averagePercentage: 90 }]);
        assert.equal(week.body.completionTrend.length, 8);
        assert.ok(week.body.recommendations.length >= 1);

        const struggle = await asStruggling.get("/api/student/analytics?range=month");
        assert.equal(struggle.body.missing, 2);
        assert.ok(struggle.body.recommendations.some(tip => /overdue/.test(tip)));
        assert.equal((await asGood.get("/api/student/analytics?range=year")).status, 400);
    });

    it("builds a month calendar from deadlines, submissions, attendance and focus", async () => {
        const month = new Date().toISOString().slice(0, 7);
        const res = await asStruggling.get(`/api/student/calendar?month=${month}`);
        assert.equal(res.status, 200);
        const events = res.body.days.flatMap(day => day.events);
        assert.ok(events.some(event => event.type === "attendance" && event.status === "absent"));
        assert.equal((await asGood.get("/api/student/calendar?month=2026-13")).status, 400);
        assert.equal((await asTeacher.get("/api/student/calendar")).status, 403);
    });
});

describe("Profile and settings", () => {
    it("updates own name and daily focus goal", async () => {
        const res = await asGood.patch("/api/me").send({ name: "Renamed Student", preferences: { dailyFocusGoalMinutes: 90 } });
        assert.equal(res.status, 200);
        assert.equal(res.body.user.name, "Renamed Student");
        assert.equal(res.body.user.preferences.dailyFocusGoalMinutes, 90);
        assert.equal((await asGood.get("/api/student/analytics")).body.dailyGoalMinutes, 90);
        assert.equal((await asGood.patch("/api/me").send({ role: "admin" })).status, 400, "role cannot be self-assigned");
    });

    it("changes the password only with the current one", async () => {
        const wrong = await asOutsider.post("/api/me/password").send({ currentPassword: "nope", newPassword: "BrandNew123" });
        assert.equal(wrong.status, 400);
        assert.equal(wrong.body.errors[0].field, "currentPassword");

        assert.equal((await asOutsider.post("/api/me/password").send({ currentPassword: PASSWORD, newPassword: "BrandNew123" })).status, 200);
        const relogin = await anonymous().post("/api/login").send({ email: outsider.email, password: "BrandNew123", role: "student" });
        assert.equal(relogin.status, 200);
    });
});

describe("Study rooms", () => {
    let room;

    it("creates a room (optionally linked to an enrolled course) with a join code", async () => {
        assert.equal((await asOutsider.post("/api/study-rooms").send({ name: "Not my course", courseId: String(course._id) })).status, 400);
        const res = await asGood.post("/api/study-rooms").send({ name: "AC101 revision", courseId: String(course._id) });
        assert.equal(res.status, 201);
        room = res.body.room;
        assert.match(room.joinCode, /^[A-Z0-9]{8}$/);
        assert.equal(room.course.code, "AC101");
        assert.equal(room.isOwner, true);
    });

    it("only members can see a room; others join with the code", async () => {
        assert.equal((await asStruggling.get(`/api/study-rooms/${room.id}`)).status, 404);
        assert.equal((await asStruggling.post("/api/study-rooms/join").send({ code: "WRONGCOD" })).status, 404);
        const joined = await asStruggling.post("/api/study-rooms/join").send({ code: room.joinCode.toLowerCase() });
        assert.equal(joined.status, 200);
        assert.equal(joined.body.room.members.length, 2);
        assert.equal((await asStruggling.post("/api/study-rooms/join").send({ code: room.joinCode })).status, 409);
        assert.equal((await asTeacher.get("/api/study-rooms")).status, 403);
    });

    it("discussion messages are shared and paginated", async () => {
        await asGood.post(`/api/study-rooms/${room.id}/messages`).send({ body: "Shall we revise streams first?" });
        await asStruggling.post(`/api/study-rooms/${room.id}/messages`).send({ body: "Yes, I'm stuck on backpressure." });
        const res = await asGood.get(`/api/study-rooms/${room.id}/messages?limit=1`);
        assert.equal(res.body.messages.length, 1);
        assert.equal(res.body.messages[0].body, "Yes, I'm stuck on backpressure.");
        assert.equal(res.body.messages[0].mine, false);
        assert.equal(res.body.hasMore, true);
        const older = await asGood.get(`/api/study-rooms/${room.id}/messages?before=${encodeURIComponent(res.body.messages[0].createdAt)}`);
        assert.equal(older.body.messages[0].body, "Shall we revise streams first?");
        assert.equal((await asOutsider.get(`/api/study-rooms/${room.id}/messages`)).status, 404);
    });

    it("tasks track group progress; resources only allow http(s) links", async () => {
        let res = await asGood.post(`/api/study-rooms/${room.id}/tasks`).send({ title: "Summarise chapter 3", assigneeId: String(struggling._id) });
        assert.equal(res.body.room.tasks[0].assigneeName, struggling.name);
        await asGood.post(`/api/study-rooms/${room.id}/tasks`).send({ title: "Make flashcards" });
        assert.equal((await asGood.post(`/api/study-rooms/${room.id}/tasks`).send({ title: "x", assigneeId: String(outsider._id) })).status, 400);

        const taskId = res.body.room.tasks[0].id;
        res = await asStruggling.patch(`/api/study-rooms/${room.id}/tasks/${taskId}`).send({ done: true });
        assert.equal(res.body.room.progress, 50);
        assert.equal((await asStruggling.delete(`/api/study-rooms/${room.id}/tasks/${res.body.room.tasks[1].id}`)).status, 403, "not the creator or owner");

        assert.equal((await asGood.post(`/api/study-rooms/${room.id}/resources`).send({ title: "Bad", url: "javascript:alert(1)" })).status, 400);
        res = await asGood.post(`/api/study-rooms/${room.id}/resources`).send({ title: "Node streams docs", url: "https://nodejs.org/api/stream.html" });
        assert.equal(res.status, 201);
        assert.equal(res.body.room.resources[0].addedByName, "Renamed Student"); // renamed in the profile test
    });

    it("ownership passes on when the owner leaves; only the owner can delete", async () => {
        assert.equal((await asStruggling.delete(`/api/study-rooms/${room.id}`)).status, 403);
        await asGood.post(`/api/study-rooms/${room.id}/leave`);
        const res = await asStruggling.get(`/api/study-rooms/${room.id}`);
        assert.equal(res.body.room.isOwner, true);
        assert.equal((await asStruggling.post(`/api/study-rooms/${room.id}/leave`)).body.message.includes("deleted"), true);
        assert.equal((await asStruggling.get(`/api/study-rooms/${room.id}`)).status, 404);
    });
});
