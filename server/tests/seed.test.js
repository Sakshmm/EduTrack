import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import { app, startTestServer, stopTestServer } from "./helpers/harness.js";
import { DEMO_PASSWORD, seedDemoData } from "../scripts/seed-data.mjs";
import "../src/models/AttendanceSession.js";
import "../src/models/Notification.js";

before(startTestServer);
after(stopTestServer);

async function demoLogin(name, role) {
    const agent = request.agent(app);
    const res = await agent.post("/api/login").send({ email: `${name}@demo.edutrack`, password: DEMO_PASSWORD, role });
    assert.equal(res.status, 200, `login ${name}`);
    return agent;
}

describe("Demo seed", () => {
    it("seeds once and refuses to run twice", async () => {
        const first = await seedDemoData();
        assert.equal(first.skipped, false);
        assert.equal(first.accounts.length, 7);
        assert.equal((await seedDemoData()).skipped, true);
    });

    it("every seeded document passes its Mongoose schema validation", async () => {
        for (const model of Object.values(mongoose.models)) {
            const docs = await model.find().select(model.schema.path("password") ? "+password" : "");
            for (const doc of docs) {
                await assert.doesNotReject(doc.validate(), `${model.modelName} ${doc._id} is invalid`);
            }
        }
    });

    it("demo accounts see role-scoped data through the real API", async () => {
        const student = await demoLogin("student", "student");
        assert.equal((await student.get("/api/assignments")).body.assignments.length, 6);
        assert.equal((await student.get("/api/courses")).body.courses.length, 3);
        const attendance = await student.get("/api/student/attendance");
        assert.equal(attendance.body.overall.percentage, 100);

        const meera = await demoLogin("student4", "student");
        assert.equal((await meera.get("/api/assignments")).body.assignments.length, 1);

        const teacher = await demoLogin("teacher", "teacher");
        const analytics = await teacher.get("/api/teacher/analytics");
        assert.equal(analytics.body.overview.totalAssignments, 5);
        assert.equal(analytics.body.overview.totalStudents, 3);

        const admin = await demoLogin("admin", "admin");
        assert.equal((await admin.get("/api/admin/overview")).body.overview.users.student.total, 4);
    });
});
