import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createCourseWith, createUser, login, startTestServer, stopTestServer } from "./helpers/harness.js";
import { attendancePercentage, parseDay } from "../src/services/attendance.service.js";

const daysAgo = n => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

let teacher, otherTeacher, s1, s2, outsider, admin;
let asTeacher, asOtherTeacher, asS1, asOutsider, asAdmin;
let course, base;

before(async () => {
    await startTestServer();
    [teacher, otherTeacher, s1, s2, outsider, admin] = await Promise.all([
        createUser("teacher"), createUser("teacher"), createUser("student"),
        createUser("student"), createUser("student"), createUser("admin")
    ]);
    ({ course } = await createCourseWith({ teacher, students: [s1, s2] }));
    base = `/api/courses/${course._id}/attendance`;
    [asTeacher, asOtherTeacher, asS1, asOutsider, asAdmin] = await Promise.all(
        [teacher, otherTeacher, s1, outsider, admin].map(login)
    );
});

after(stopTestServer);

describe("attendance rules (unit)", () => {
    it("excused sessions do not count against the student", () => {
        assert.equal(attendancePercentage({ present: 3, late: 1, absent: 0, excused: 5 }), 100);
        assert.equal(attendancePercentage({ present: 1, absent: 1 }), 50);
        assert.equal(attendancePercentage({ excused: 2 }), null);
    });

    it("parses only real calendar dates", () => {
        assert.equal(parseDay("2026-02-30"), null);
        assert.equal(parseDay("26-1-1"), null);
        assert.equal(parseDay("2026-03-01").toISOString(), "2026-03-01T00:00:00.000Z");
    });
});

describe("Attendance API", () => {
    it("the course teacher records a session (create, then replace)", async () => {
        let res = await asTeacher.put(`${base}/${daysAgo(2)}`).send({
            topic: "Event loop",
            records: [{ studentId: String(s1._id), status: "present" }, { studentId: String(s2._id), status: "absent" }]
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.session.percentage, 50);

        res = await asTeacher.put(`${base}/${daysAgo(2)}`).send({
            topic: "Event loop (revised)",
            records: [{ studentId: String(s1._id), status: "present" }, { studentId: String(s2._id), status: "late" }]
        });
        assert.equal(res.body.session.late, 1);

        const list = await asTeacher.get(base);
        assert.equal(list.body.sessions.length, 1, "same day must replace, not duplicate");
        assert.equal(list.body.sessions[0].topic, "Event loop (revised)");
    });

    it("validates dates, statuses and enrollment", async () => {
        const mark = status => ({ records: [{ studentId: String(s1._id), status }] });
        assert.equal((await asTeacher.put(`${base}/2026-02-30`).send(mark("present"))).status, 400);
        assert.equal((await asTeacher.put(`${base}/${daysAgo(-3)}`).send(mark("present"))).status, 400, "future date");
        assert.equal((await asTeacher.put(`${base}/${daysAgo(1)}`).send(mark("sleeping"))).status, 400);
        assert.equal((await asTeacher.put(`${base}/${daysAgo(1)}`)
            .send({ records: [{ studentId: String(outsider._id), status: "present" }] })).status, 400);
        assert.equal((await asTeacher.put(`${base}/${daysAgo(1)}`).send({
            records: [{ studentId: String(s1._id), status: "present" }, { studentId: String(s1._id), status: "absent" }]
        })).status, 400, "duplicate student");
    });

    it("only the course's teachers and admins can access the register", async () => {
        assert.equal((await asOtherTeacher.get(base)).status, 404);
        assert.equal((await asOtherTeacher.put(`${base}/${daysAgo(1)}`)
            .send({ records: [{ studentId: String(s1._id), status: "absent" }] })).status, 404);
        assert.equal((await asS1.get(base)).status, 403);
        assert.equal((await asAdmin.get(base)).status, 200);
    });

    it("a day's register lists the whole roster, including unmarked students", async () => {
        await asTeacher.put(`${base}/${daysAgo(1)}`).send({ records: [{ studentId: String(s1._id), status: "excused" }] });
        const res = await asTeacher.get(`${base}/${daysAgo(1)}`);
        assert.equal(res.body.session.exists, true);
        const statuses = Object.fromEntries(res.body.session.students.map(item => [item.email, item.status]));
        assert.deepEqual(statuses, { [s1.email]: "excused", [s2.email]: null });

        const empty = await asTeacher.get(`${base}/${daysAgo(10)}`);
        assert.equal(empty.body.session.exists, false);
        assert.equal(empty.body.session.students.length, 2);
    });

    it("summarises per student (lowest attendance first) and per student across courses", async () => {
        const summary = await asTeacher.get(`${base}/summary`);
        assert.equal(summary.body.sessionCount, 2);
        const byEmail = Object.fromEntries(summary.body.students.map(item => [item.email, item]));
        assert.equal(byEmail[s1.email].percentage, 100); // present + excused
        assert.equal(byEmail[s2.email].late, 1);

        const mine = await asS1.get("/api/student/attendance");
        assert.equal(mine.status, 200);
        assert.equal(mine.body.courses[0].course.code, course.code);
        assert.equal(mine.body.courses[0].excused, 1);
        assert.equal(mine.body.overall.percentage, 100);

        assert.equal((await asTeacher.get("/api/student/attendance")).status, 403);
        assert.deepEqual((await asOutsider.get("/api/student/attendance")).body.courses, []);
    });

    it("filters by date range and deletes a session", async () => {
        const ranged = await asTeacher.get(`${base}?from=${daysAgo(1)}&to=${daysAgo(0)}`);
        assert.equal(ranged.body.sessions.length, 1);

        assert.equal((await asTeacher.delete(`${base}/${daysAgo(1)}`)).status, 200);
        assert.equal((await asTeacher.delete(`${base}/${daysAgo(1)}`)).status, 404);
    });
});
