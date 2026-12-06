import "./helpers/env.js";
import { INTERNAL_API_KEY, PORTS } from "./helpers/services-env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, createCourseWith, createUser, PASSWORD, startTestServer, stopTestServer } from "./helpers/harness.js";

const servicesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "services");
const GATEWAY = `http://127.0.0.1:${PORTS.gateway}`;
const children = [];
let apiServer, teacher, student, course;

function startService(name, env) {
    const child = spawn(process.execPath, [path.join(servicesDir, name, "index.mjs")], {
        env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"]
    });
    child.output = "";
    child.stdout.on("data", chunk => { child.output += chunk; });
    child.stderr.on("data", chunk => { child.output += chunk; });
    children.push(child);
    return child;
}

async function waitFor(check, label, timeoutMs = 15000) {
    const started = Date.now();
    for (;;) {
        try { if (await check()) return; } catch { /* not up yet */ }
        if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting for ${label}\n${children.map(c => c.output).join("\n")}`);
        await new Promise(resolve => setTimeout(resolve, 100));
    }
}

async function gatewayLogin(user) {
    const res = await fetch(`${GATEWAY}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, password: PASSWORD, role: user.role })
    });
    assert.equal(res.status, 200);
    return res.headers.get("set-cookie").split(";")[0];
}

/** Read an SSE stream until a frame matching `pattern` arrives. */
async function readUntil(reader, pattern, timeoutMs = 5000) {
    const decoder = new TextDecoder();
    let text = "";
    const deadline = Date.now() + timeoutMs;
    while (!pattern.test(text)) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error(`SSE timeout; received:\n${text}`);
        const result = await Promise.race([reader.read(), new Promise(resolve => setTimeout(() => resolve({ timeout: true }), remaining))]);
        if (result.timeout || result.done) continue;
        text += decoder.decode(result.value, { stream: true });
    }
    return text;
}

before(async () => {
    await startTestServer();
    teacher = await createUser("teacher");
    student = await createUser("student");
    ({ course } = await createCourseWith({ teacher, students: [student] }));

    apiServer = app.listen(PORTS.api, "127.0.0.1");
    startService("realtime", { REALTIME_PORT: PORTS.realtime, JWT_SECRET: process.env.JWT_SECRET, INTERNAL_API_KEY });
    const services = `api=http://127.0.0.1:${PORTS.api},http://127.0.0.1:${PORTS.deadApi};realtime=http://127.0.0.1:${PORTS.realtime}`;
    startService("gateway", { GATEWAY_PORT: PORTS.gateway, SERVICES: services, HEALTH_INTERVAL_MS: "300", RATE_LIMIT: "1000" });
    startService("gateway", { GATEWAY_PORT: PORTS.strictGateway, SERVICES: services, HEALTH_INTERVAL_MS: "300", RATE_LIMIT: "5" });

    await waitFor(async () => {
        const res = await fetch(`${GATEWAY}/gateway/health`);
        const { services: registry } = await res.json();
        return registry.api[0].healthy && registry.realtime[0].healthy;
    }, "gateway + services");
    await waitFor(() => fetch(`http://127.0.0.1:${PORTS.strictGateway}/gateway/health`).then(r => r.ok), "strict gateway");
});

after(async () => {
    for (const child of children) child.kill();
    apiServer?.close();
    await stopTestServer();
});

describe("API gateway and service discovery (raw node:http)", () => {
    it("discovers instances and only marks reachable ones healthy", async () => {
        const { services } = await (await fetch(`${GATEWAY}/gateway/health`)).json();
        assert.equal(services.api.length, 2);
        assert.equal(services.api.find(item => item.url.endsWith(`:${PORTS.api}`)).healthy, true);
        assert.equal(services.api.find(item => item.url.endsWith(`:${PORTS.deadApi}`)).healthy, false);
        assert.equal(services.realtime[0].healthy, true);
    });

    it("routes API traffic only to healthy instances and propagates request ids", async () => {
        const cookie = await gatewayLogin(student);
        for (let i = 0; i < 6; i++) {
            const res = await fetch(`${GATEWAY}/api/me`, { headers: { Cookie: cookie, "X-Request-Id": `trace-${i}` } });
            assert.equal(res.status, 200);
            assert.equal(res.headers.get("x-served-by"), `api@http://127.0.0.1:${PORTS.api}`);
            assert.equal(res.headers.get("x-request-id"), `trace-${i}`, "the API saw the gateway's request id");
        }
    });

    it("keeps internal endpoints private", async () => {
        const viaGateway = await fetch(`${GATEWAY}/realtime/publish`, { method: "POST", body: "{}" });
        assert.equal(viaGateway.status, 404);
        const direct = await fetch(`http://127.0.0.1:${PORTS.realtime}/publish`, { method: "POST", body: "{}" });
        assert.equal(direct.status, 401, "the realtime service itself requires the internal key");
    });

    it("rate limits per client", async () => {
        const statuses = [];
        for (let i = 0; i < 7; i++) statuses.push((await fetch(`http://127.0.0.1:${PORTS.strictGateway}/api/health`)).status);
        assert.deepEqual(statuses.slice(0, 5), [200, 200, 200, 200, 200]);
        assert.equal(statuses.at(-1), 429);
    });
});

describe("Realtime microservice (Server-Sent Events)", () => {
    it("rejects streams without a valid login", async () => {
        assert.equal((await fetch(`${GATEWAY}/realtime/stream`)).status, 401);
        const forged = await fetch(`${GATEWAY}/realtime/stream`, { headers: { Cookie: "token=eyJhbGciOiJub25lIn0.eyJpZCI6IngifQ." } });
        assert.equal(forged.status, 401);
    });

    it("pushes a live notification when the teacher publishes an assignment", async () => {
        const studentCookie = await gatewayLogin(student);
        const controller = new AbortController();
        const stream = await fetch(`${GATEWAY}/realtime/stream`, { headers: { Cookie: studentCookie }, signal: controller.signal });
        assert.equal(stream.status, 200);
        assert.match(stream.headers.get("content-type"), /text\/event-stream/);
        const reader = stream.body.getReader();
        await readUntil(reader, /event: hello/);

        const teacherCookie = await gatewayLogin(teacher);
        const created = await fetch(`${GATEWAY}/api/assignments`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Cookie: teacherCookie },
            body: JSON.stringify({ title: "Realtime lab", dueDate: new Date(Date.now() + 864e5).toISOString(), courseId: String(course._id) })
        });
        assert.equal(created.status, 201);

        const frames = await readUntil(reader, /event: notification[\s\S]*Realtime lab/);
        assert.match(frames, /"type":"assignment.created"/);
        controller.abort();
    });
});

describe("Failover", () => {
    it("returns 503 once no healthy instance of a service is left", async () => {
        await new Promise(resolve => apiServer.close(resolve));
        apiServer = null;
        await waitFor(async () => (await fetch(`${GATEWAY}/api/health`)).status === 503, "api marked unhealthy", 5000);
        const res = await fetch(`${GATEWAY}/api/health`);
        assert.match((await res.json()).message, /unavailable/);
    });
});
