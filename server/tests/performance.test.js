import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { startTestServer, stopTestServer } from "./helpers/harness.js";
import { HOT_QUERIES, planStages } from "../src/services/queryPlans.js";

let ids;

before(async () => {
    await startTestServer();
    const db = mongoose.connection.db;
    const oid = () => new mongoose.Types.ObjectId();
    ids = { assignmentId: oid(), studentId: oid(), teacherId: oid(), courseId: oid() };
    await db.collection("assignments").insertMany(Array.from({ length: 50 }, (_, i) => ({
        title: `A${i}`, teacherId: i % 2 ? ids.teacherId : oid(), courseId: i % 3 ? ids.courseId : oid(), dueDate: new Date(Date.now() + i * 1e6)
    })));
    // 30 submissions for one assignment (different students) + 30 by one student (different assignments).
    await db.collection("submissions").insertMany([
        ...Array.from({ length: 30 }, (_, i) => ({ assignmentId: ids.assignmentId, studentId: oid(), submittedAt: new Date(Date.now() - i * 1e6) })),
        ...Array.from({ length: 30 }, (_, i) => ({ assignmentId: oid(), studentId: ids.studentId, submittedAt: new Date(Date.now() - i * 1e6) }))
    ]);
    await db.collection("notifications").insertMany(Array.from({ length: 40 }, (_, i) => ({
        userId: i % 2 ? ids.studentId : oid(), type: "announcement", title: "n", readAt: null, createdAt: new Date(Date.now() - i * 1e6)
    })));
});

after(stopTestServer);

describe("Hot queries use indexes (no collection scans, no in-memory sorts)", () => {
    for (const query of HOT_QUERIES) {
        it(query.name, async () => {
            const explain = await query.build(mongoose.connection.db, ids).explain("executionStats");
            const stages = planStages(explain.queryPlanner.winningPlan);
            assert.ok(stages.includes("IXSCAN"), `expected an index scan, got ${stages.join(" → ")}`);
            assert.ok(!stages.includes("COLLSCAN"), "collection scan");
            assert.ok(!stages.includes("SORT"), "in-memory sort");
            assert.equal(explain.executionStats.totalDocsExamined, explain.executionStats.nReturned, "examined only what it returned");
        });
    }
});
