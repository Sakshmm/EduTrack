import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createCourseWith, createUser, login, startTestServer, stopTestServer } from "./helpers/harness.js";
import { Assignment } from "../src/models/Assignment.js";

const HOUR = 3_600_000;
const inHours = hours => new Date(Date.now() + hours * HOUR).toISOString();

let admin, t1, t2, s1, s2, s3, outsider;
let asAdmin, asT1, asT2, asS1, asS2, asS3, asOutsider;
let c1, c2;
let a1, a0, a2;

before(async () => {
    await startTestServer();
    [admin, t1, t2, s1, s2, s3, outsider] = await Promise.all([
        createUser("admin"), createUser("teacher"), createUser("teacher"),
        createUser("student"), createUser("student"), createUser("student"), createUser("student")
    ]);
    ({ course: c1 } = await createCourseWith({ teacher: t1, students: [s1, s2] }));
    ({ course: c2 } = await createCourseWith({ teacher: t2, students: [s3] }));
    [asAdmin, asT1, asT2, asS1, asS2, asS3, asOutsider] = await Promise.all(
        [admin, t1, t2, s1, s2, s3, outsider].map(login)
    );
});

after(stopTestServer);

const upload = (agent, url, content, name = "work.txt") =>
    agent.post(url).attach("assignmentFile", Buffer.from(content), name);

describe("Assignment CRUD & authorization", () => {
    it("teachers create assignments only for courses they teach", async () => {
        let res = await asT1.post("/api/assignments")
            .send({ title: "Streams lab", dueDate: inHours(72), courseId: String(c1._id), maxMarks: 50 });
        assert.equal(res.status, 201);
        assert.equal(res.body.assignment.maxMarks, 50);
        a1 = res.body.assignment;

        // Course-less, like the original teacher dashboard creates.
        res = await asT1.post("/api/assignments").send({ title: "Legacy essay", dueDate: inHours(200) });
        assert.equal(res.status, 201);
        assert.equal(res.body.assignment.courseId, null);
        a0 = res.body.assignment;

        res = await asT2.post("/api/assignments").send({ title: "Mongo lab", dueDate: inHours(30), courseId: String(c2._id) });
        a2 = res.body.assignment;

        assert.equal((await asT1.post("/api/assignments")
            .send({ title: "Sneaky", dueDate: inHours(5), courseId: String(c2._id) })).status, 403);
        assert.equal((await asS1.post("/api/assignments").send({ title: "x", dueDate: inHours(5) })).status, 403);
        assert.equal((await asT1.post("/api/assignments").send({ title: "x", dueDate: inHours(5), maxMarks: 0 })).status, 400);
    });

    it("students only see assignments of their enrolled courses (the visibility fix)", async () => {
        const titles = async agent => (await agent.get("/api/assignments")).body.assignments.map(item => item.title).sort();

        assert.deepEqual(await titles(asS1), ["Legacy essay", "Streams lab"]);
        assert.deepEqual(await titles(asS3), ["Mongo lab"]);
        assert.deepEqual(await titles(asOutsider), []);
        assert.deepEqual(await titles(asT2), ["Mongo lab"]);
        assert.equal((await titles(asAdmin)).length, 3);
    });

    it("single assignments outside a user's scope are 404", async () => {
        assert.equal((await asS1.get(`/api/assignments/${a2.id}`)).status, 404);
        assert.equal((await asOutsider.get(`/api/assignments/${a0.id}`)).status, 404);
        assert.equal((await asT2.get(`/api/assignments/${a1.id}`)).status, 404);

        const res = await asS1.get(`/api/assignments/${a1.id}`);
        assert.equal(res.status, 200);
        assert.equal(res.body.assignment.course.code, c1.code);
        assert.equal(res.body.assignment.mySubmission, null);
    });

    it("supports filters, search and pagination", async () => {
        let res = await asS1.get(`/api/assignments?courseId=${c1._id}`);
        assert.deepEqual(res.body.assignments.map(item => item.title), ["Streams lab"]);

        res = await asS1.get("/api/assignments?q=essay");
        assert.deepEqual(res.body.assignments.map(item => item.title), ["Legacy essay"]);

        res = await asAdmin.get("/api/assignments?page=1&limit=2");
        assert.equal(res.body.assignments.length, 2);
        assert.deepEqual(res.body.pagination, { page: 1, limit: 2, total: 3, totalPages: 2 });

        assert.equal((await asS1.get("/api/assignments?when=bogus")).status, 400);
    });

    it("only the owner (or an admin) can update or delete", async () => {
        assert.equal((await asT2.patch(`/api/assignments/${a1.id}`).send({ title: "Mine now" })).status, 404);
        assert.equal((await asS1.patch(`/api/assignments/${a1.id}`).send({ title: "Mine now" })).status, 403);
        assert.equal((await asT2.delete(`/api/assignments/${a1.id}`)).status, 404);

        const res = await asT1.patch(`/api/assignments/${a1.id}`).send({ description: "Pipe a 1 GB file" });
        assert.equal(res.status, 200);
        assert.equal(res.body.assignment.title, "Streams lab");
        assert.equal((await asAdmin.patch(`/api/assignments/${a1.id}`).send({ maxMarks: 100 })).status, 200);

        const temp = await asT1.post("/api/assignments").send({ title: "Temp", dueDate: inHours(10) });
        assert.equal((await asT1.delete(`/api/assignments/${temp.body.assignment.id}`)).status, 200);
        assert.equal(await Assignment.exists({ _id: temp.body.assignment.id }), null);
    });
});

describe("Submissions, history & grading", () => {
    let submissionId;

    it("enrolled students submit; outsiders and other courses cannot", async () => {
        assert.equal((await upload(asOutsider, `/api/assignments/${a1.id}/upload`, "x")).status, 404);
        assert.equal((await upload(asS3, `/api/assignments/${a1.id}/upload`, "x")).status, 404);

        const res = await upload(asS1, `/api/assignments/${a1.id}/upload`, "version one");
        assert.equal(res.status, 201);
        assert.equal(res.body.submission.attempt, 1);
        assert.equal(res.body.submission.filePath, undefined);
        submissionId = res.body.submission.id;
    });

    it("an assignment with submissions cannot be deleted or moved to another course", async () => {
        assert.equal((await asT1.delete(`/api/assignments/${a1.id}`)).status, 409);
        const { course: c3 } = await createCourseWith({ teacher: t1 });
        assert.equal((await asT1.patch(`/api/assignments/${a1.id}`).send({ courseId: String(c3._id) })).status, 409);
    });

    it("resubmission keeps earlier versions downloadable", async () => {
        const res = await upload(asS1, `/api/submissions/${submissionId}/resubmit`, "version two", "work-v2.txt");
        assert.equal(res.status, 200);
        assert.equal(res.body.submission.attempt, 2);
        assert.equal(res.body.submission.history.length, 1);
        assert.equal(res.body.submission.history[0].fileName, "work.txt");

        assert.equal((await asT1.get(`/api/submissions/${submissionId}/download`)).text, "version two");
        assert.equal((await asT1.get(`/api/submissions/${submissionId}/download?attempt=1`)).text, "version one");
        assert.equal((await asT1.get(`/api/submissions/${submissionId}/download?attempt=9`)).status, 404);
    });

    it("only the owner can resubmit; only the assignment's teacher can view", async () => {
        assert.equal((await upload(asS2, `/api/submissions/${submissionId}/resubmit`, "hijack")).status, 403);
        assert.equal((await asT2.get(`/api/submissions/${submissionId}`)).status, 403);
        assert.equal((await asS2.get(`/api/submissions/${submissionId}/download`)).status, 403);

        const res = await asS1.get(`/api/submissions/${submissionId}`);
        assert.equal(res.status, 200);
        assert.equal(res.body.submission.assignment.title, "Streams lab");
    });

    it("grading validates the score and authorization", async () => {
        assert.equal((await asT1.patch(`/api/submissions/${submissionId}/grade`).send({ score: 101 })).status, 400);
        assert.equal((await asT1.patch(`/api/submissions/${submissionId}/grade`).send({ score: -1 })).status, 400);
        assert.equal((await asT2.patch(`/api/submissions/${submissionId}/grade`).send({ score: 50 })).status, 403);
        assert.equal((await asS1.patch(`/api/submissions/${submissionId}/grade`).send({ score: 100 })).status, 403);

        const res = await asT1.patch(`/api/submissions/${submissionId}/grade`).send({ score: 87, feedback: "Solid backpressure handling" });
        assert.equal(res.status, 200);
        assert.deepEqual(
            { score: res.body.submission.grade.score, max: res.body.submission.grade.maxScore, pct: res.body.submission.grade.percentage },
            { score: 87, max: 100, pct: 87 }
        );
        assert.equal(res.body.submission.status, "Reviewed");
    });

    it("graded work is locked and maxMarks cannot drop below an existing grade", async () => {
        assert.equal((await upload(asS1, `/api/submissions/${submissionId}/resubmit`, "v3")).status, 409);
        assert.equal((await asT1.patch(`/api/assignments/${a1.id}`).send({ maxMarks: 80 })).status, 409);
    });

    it("students see their grade; teachers see grades in the submission list", async () => {
        const mine = await asS1.get("/api/my-submissions");
        assert.equal(mine.body.submissions[0].grade.score, 87);
        assert.equal(mine.body.submissions[0].course.code, c1.code);

        const detail = await asS1.get(`/api/assignments/${a1.id}`);
        assert.equal(detail.body.assignment.mySubmission.grade.percentage, 87);

        const list = await asT1.get(`/api/assignments/${a1.id}/submissions`);
        assert.equal(list.body.submissions[0].studentName, s1.name);
        assert.equal(list.body.submissions[0].attempt, 2);
        assert.equal("filePath" in list.body.submissions[0], false);
    });

    it("enforces the late-submission policy", async () => {
        const strict = await asT1.post("/api/assignments")
            .send({ title: "Closed", dueDate: inHours(-1), courseId: String(c1._id), allowLateSubmissions: false });
        assert.equal((await upload(asS2, `/api/assignments/${strict.body.assignment.id}/upload`, "late")).status, 400);

        const lenient = await asT1.post("/api/assignments")
            .send({ title: "Open late", dueDate: inHours(-1), courseId: String(c1._id) });
        const res = await upload(asS2, `/api/assignments/${lenient.body.assignment.id}/upload`, "late");
        assert.equal(res.status, 201);
        assert.equal(res.body.submission.status, "Late");
    });
});

describe("Scoped analytics", () => {
    it("teacher analytics counts only students who can see each assignment", async () => {
        const res = await asT1.get("/api/teacher/analytics");
        assert.equal(res.status, 200);
        assert.equal(res.body.overview.totalStudents, 2);

        const streams = res.body.assignments.find(row => row.title === "Streams lab");
        assert.equal(streams.audience, 2);
        assert.equal(streams.submissionCount, 1);
        assert.equal(streams.pendingCount, 1);
        assert.equal(streams.gradedCount, 1);
        assert.equal(streams.averagePercentage, 87);
    });

    it("deadline risks only include the student's own assignments", async () => {
        const res = await asS3.get("/api/student/deadline-risks");
        assert.deepEqual(res.body.risks.map(item => item.title), ["Mongo lab"]);
    });
});
