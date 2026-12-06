import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createUser, login, startTestServer, stopTestServer } from "./helpers/harness.js";

let asAdmin, asTeacher;

before(async () => {
    await startTestServer();
    [asAdmin, asTeacher] = await Promise.all([createUser("admin"), createUser("teacher")].map(async user => login(await user)));
});
after(stopTestServer);

describe("Admin System Health (global objects, os, event loop)", () => {
    it("reports runtime, host, database and cache status", async () => {
        const res = await asAdmin.get("/api/admin/system");
        assert.equal(res.status, 200);
        const { runtime, database, cache } = res.body;
        assert.equal(runtime.node, process.version);
        assert.equal(runtime.pid, process.pid);
        assert.ok(runtime.memoryMb.heapUsed > 0);
        assert.ok(runtime.host.cpus >= 1);
        assert.equal(typeof runtime.eventLoopDelayMs.p99, "number");
        assert.equal(database.state, "connected");
        assert.equal(typeof database.pingMs, "number");
        assert.equal(cache.backend, "memory");
    });

    it("runs a real event-loop experiment and returns the observed order", async () => {
        const res = await asAdmin.get("/api/admin/system/event-loop-demo");
        const order = res.body.order;
        assert.deepEqual(order.slice(0, 3), [
            "synchronous code",
            "process.nextTick (next-tick queue)",
            "Promise.then (microtask)"
        ]);
        assert.equal(order.length, 5);
    });

    it("is admin-only", async () => {
        assert.equal((await asTeacher.get("/api/admin/system")).status, 403);
    });
});
