/**
 * End-to-end smoke test for the EduTrack server.
 *
 * Boots the real server as a child process against a throwaway in-memory
 * MongoDB (never your Atlas database), seeds a teacher and a student, then
 * exercises every existing feature over HTTP.
 *
 * Usage:  npm run smoke
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import bcrypt from "bcrypt";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;

let passed = 0;
const failures = [];

function check(name, condition, detail = "") {
    if (condition) {
        passed++;
        console.log(`  ✔ ${name}`);
    } else {
        failures.push(name);
        console.log(`  ✘ ${name} ${detail}`);
    }
}

async function request(method, url, { cookie, json, form, redirect = "manual" } = {}) {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    let body;
    if (json !== undefined) {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(json);
    } else if (form) {
        body = form;
    }
    const res = await fetch(BASE + url, { method, headers, body, redirect });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, headers: res.headers, text, data };
}

async function login(email, password, role) {
    const res = await request("POST", "/api/login", { json: { email, password, role } });
    const setCookie = res.headers.get("set-cookie") || "";
    return { ...res, cookie: setCookie.split(";")[0] };
}

async function waitForServer(child) {
    for (let i = 0; i < 60; i++) {
        if (child.exitCode !== null) throw new Error("Server exited during startup.");
        try {
            await fetch(BASE + "/");
            return;
        } catch {
            await new Promise(r => setTimeout(r, 250));
        }
    }
    throw new Error("Server did not start within 15 seconds.");
}

async function main() {
    const mongo = await MongoMemoryServer.create();
    const uri = mongo.getUri("edutrack_smoke");

    // Seed users directly (there is no registration endpoint yet).
    await mongoose.connect(uri);
    const hash = await bcrypt.hash("Password123!", 10);
    const users = mongoose.connection.collection("users");
    const { insertedIds } = await users.insertMany([
        { name: "Tara Teacher", email: "teacher@test.dev", password: hash, role: "teacher" },
        { name: "Sam Student", email: "student@test.dev", password: hash, role: "student" },
        { name: "Sia Student", email: "student2@test.dev", password: hash, role: "student" },
        // Not enrolled anywhere: must not see the teacher's assignments.
        { name: "Out Sider", email: "outsider@test.dev", password: hash, role: "student" }
    ]);
    // Tara teaches a course that Sam and Sia are enrolled in.
    const { insertedId: departmentId } = await mongoose.connection.collection("departments")
        .insertOne({ name: "Computer Science", code: "CSE" });
    const { insertedId: courseId } = await mongoose.connection.collection("courses")
        .insertOne({ code: "CS201", title: "Node.js", departmentId, teacherIds: [insertedIds[0]], isActive: true });
    await mongoose.connection.collection("enrollments").insertMany([
        { courseId, studentId: insertedIds[1], status: "active", enrolledAt: new Date() },
        { courseId, studentId: insertedIds[2], status: "active", enrolledAt: new Date() }
    ]);
    await mongoose.disconnect();

    // Uploads go to a temp folder that is deleted afterwards.
    const uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "edutrack-smoke-"));

    // Real env vars take precedence over server/.env (dotenv never overrides them).
    const child = spawn(process.execPath, ["server.js"], {
        cwd: serverDir,
        env: {
            ...process.env,
            MONGODB_URI: uri,
            JWT_SECRET: "smoke-test-secret",
            PORT: String(PORT),
            NODE_ENV: "test",
            UPLOAD_DIR: uploadDir,
            CLIENT_ORIGIN: "http://localhost:5173"
        },
        stdio: ["ignore", "pipe", "pipe"]
    });
    let serverLog = "";
    child.stdout.on("data", d => { serverLog += d; });
    child.stderr.on("data", d => { serverLog += d; });

    try {
        await waitForServer(child);

        console.log("\nPages & static files");
        let r = await request("GET", "/");
        check("GET / serves the login page", r.status === 200 && r.text.includes("Sign in to EduTrack"));
        r = await request("GET", "/demo");
        check("GET /demo serves the DOM/Promises demo", r.status === 200 && r.text.includes("app.js"));
        r = await request("GET", "/app.js");
        check("legacy assets are served", r.status === 200);
        for (const p of ["/server.js", "/package.json", "/.env", "/models/User.js", "/node_modules/express/package.json"]) {
            r = await request("GET", p);
            check(`${p} is NOT exposed`, r.status === 404 || r.status === 403, `(got ${r.status})`);
        }
        r = await request("GET", "/student.html");
        check("dashboard without login redirects to /", r.status === 302 && r.headers.get("location") === "/");

        console.log("\nAuthentication");
        const wrongPw = await login("teacher@test.dev", "nope", "teacher");
        const noUser = await login("ghost@test.dev", "nope", "teacher");
        check("wrong password → 401", wrongPw.status === 401);
        check("unknown email → identical 401 (no enumeration)",
            noUser.status === 401 && noUser.data?.message === wrongPw.data?.message);
        const noPwRole = await login("teacher@test.dev", "nope", "student");
        check("wrong role + wrong password → 401 (role not revealed)", noPwRole.status === 401);
        const wrongRole = await login("teacher@test.dev", "Password123!", "student");
        check("correct password, wrong role → 403", wrongRole.status === 403);
        r = await request("POST", "/api/login", { json: {} });
        check("missing fields → 400", r.status === 400);

        const teacher = await login("teacher@test.dev", "Password123!", "teacher");
        const student = await login("student@test.dev", "Password123!", "student");
        const student2 = await login("student2@test.dev", "Password123!", "student");
        check("teacher login sets httpOnly cookie", teacher.status === 200 &&
            /HttpOnly/i.test(teacher.headers.get("set-cookie") || ""));
        check("student login → 200", student.status === 200 && student.data.user.role === "student");

        r = await request("GET", "/api/me", { cookie: student.cookie });
        check("GET /api/me returns user without password", r.status === 200 && !("password" in r.data.user));
        r = await request("GET", "/api/me");
        check("GET /api/me without cookie → 401", r.status === 401);
        r = await request("GET", "/student.html", { cookie: student.cookie });
        check("student can open student.html", r.status === 200 && r.text.includes("<html"));
        r = await request("GET", "/teacher.html", { cookie: student.cookie });
        check("student cannot open teacher.html (redirected)", r.status === 302);

        console.log("\nAssignments");
        const due = new Date(Date.now() + 36 * 3600 * 1000).toISOString();
        r = await request("POST", "/api/assignments", { cookie: teacher.cookie, json: { title: "Event Loop Essay", description: "Explain phases", dueDate: due } });
        check("teacher creates assignment → 201", r.status === 201);
        const assignmentId = r.data?.assignment?.id;
        check("created assignment has `id`", Boolean(assignmentId));
        r = await request("POST", "/api/assignments", { cookie: student.cookie, json: { title: "x", dueDate: due } });
        check("student cannot create assignment → 403", r.status === 403);
        r = await request("POST", "/api/assignments", { cookie: teacher.cookie, json: { title: "No date" } });
        check("missing dueDate → 400", r.status === 400);
        r = await request("GET", "/api/assignments", { cookie: teacher.cookie });
        check("teacher list includes `id` (dropdowns work)", r.status === 200 && r.data.assignments[0]?.id === assignmentId);
        r = await request("GET", "/api/assignments", { cookie: student.cookie });
        check("enrolled student sees the teacher's assignment", r.status === 200 && r.data.assignments.length === 1);
        const outsider = await login("outsider@test.dev", "Password123!", "student");
        r = await request("GET", "/api/assignments", { cookie: outsider.cookie });
        check("unenrolled student sees NO assignments", r.status === 200 && r.data.assignments.length === 0);
        r = await request("POST", `/api/assignments/${assignmentId}/submit`, { cookie: outsider.cookie });
        check("unenrolled student cannot submit (404)", r.status === 404);
        r = await request("GET", "/api/student/deadline-risks", { cookie: outsider.cookie });
        check("unenrolled student has no deadline risks", r.status === 200 && r.data.risks.length === 0);

        console.log("\nSubmissions & uploads");
        const upload = (cookie, name, content, type = "text/plain") => {
            const form = new FormData();
            form.append("assignmentFile", new Blob([content], { type }), name);
            return request("POST", `/api/assignments/${assignmentId}/upload`, { cookie, form });
        };
        const essay = "The Node.js event loop processes timers, pending callbacks, poll, check and close phases in order.";
        r = await upload(student.cookie, "essay.txt", essay);
        check("student uploads .txt → 201", r.status === 201, JSON.stringify(r.data));
        r = await upload(student.cookie, "essay.txt", essay);
        check("duplicate submission → 400", r.status === 400);
        r = await upload(student2.cookie, "virus.exe", "MZ");
        check("disallowed extension → 400 with message", r.status === 400 && /Only PDF/.test(r.data?.message));
        r = await upload(student2.cookie, "mine.txt", essay + " Also microtasks run between phases.");
        check("second student uploads → 201", r.status === 201);
        r = await request("POST", `/api/assignments/${assignmentId}/submit`, { cookie: student.cookie });
        check("submit without file after upload → 400 (already submitted)", r.status === 400);

        r = await request("GET", `/api/assignments/${assignmentId}/submissions`, { cookie: teacher.cookie });
        const sub = r.data?.submissions?.find(s => s.studentEmail === "student@test.dev");
        check("teacher sees submissions", r.status === 200 && r.data.submissions.length === 2);
        check("submission has id + studentName", Boolean(sub?.id) && sub?.studentName === "Sam Student");
        check("submission does not leak filePath/extractedText", sub && !("filePath" in sub) && !("extractedText" in sub));
        r = await request("GET", `/api/assignments/${assignmentId}/submissions`, { cookie: student.cookie });
        check("student cannot list submissions → 403", r.status === 403);

        r = await request("PATCH", `/api/submissions/${sub.id}/feedback`, { cookie: teacher.cookie, json: { feedback: "Good work" } });
        check("PATCH feedback (used by teacher.html) → 200", r.status === 200 && r.data.submission.status === "Reviewed");
        r = await request("PUT", `/api/submissions/${sub.id}/feedback`, { cookie: teacher.cookie, json: { feedback: "Great work" } });
        check("PUT feedback still works → 200", r.status === 200);
        r = await request("PATCH", `/api/submissions/undefined/feedback`, { cookie: teacher.cookie, json: { feedback: "x" } });
        check("malformed id → 400 (not 500)", r.status === 400);

        r = await request("GET", `/api/submissions/${sub.id}/download`, { cookie: teacher.cookie });
        check("teacher downloads file", r.status === 200 && r.text === essay);
        r = await request("GET", `/api/submissions/${sub.id}/download`, { cookie: student2.cookie });
        check("other student cannot download → 403", r.status === 403);

        r = await request("GET", "/api/my-submissions", { cookie: student.cookie });
        check("student sees own feedback", r.status === 200 && r.data.submissions[0]?.feedback === "Great work");

        console.log("\nIntelligence features");
        r = await request("GET", `/api/assignments/${assignmentId}/similarity`, { cookie: teacher.cookie });
        check("similarity checker → 200 with 1 comparison", r.status === 200 && r.data.comparisons.length === 1);
        r = await request("GET", "/api/teacher/analytics", { cookie: teacher.cookie });
        check("teacher analytics", r.status === 200 && r.data.overview.totalSubmissions === 2 && r.data.overview.totalStudents === 2);
        r = await request("GET", "/api/student/deadline-risks", { cookie: student2.cookie });
        check("deadline risks", r.status === 200 && Array.isArray(r.data.risks));
        r = await request("POST", "/api/student/study-plan", { cookie: student.cookie, json: { availableHours: 4 } });
        check("study plan", r.status === 200 && r.data.availableHours === 4);
        r = await request("POST", "/api/student/study-plan", { cookie: student.cookie, json: { availableHours: 99 } });
        check("study plan validation → 400", r.status === 400);
        r = await request("POST", "/api/student/focus-sessions", { cookie: student.cookie, json: { durationMinutes: 25 } });
        check("save focus session → 201", r.status === 201);
        r = await request("GET", "/api/student/productivity", { cookie: student.cookie });
        check("productivity stats", r.status === 200 && r.data.todayMinutes === 25 && r.data.daily.length === 7);

        console.log("\nArchitecture & security");
        r = await request("GET", "/api/health");
        check("GET /api/health → ok", r.status === 200 && r.data?.database === "connected");
        r = await request("GET", "/api/v1/me", { cookie: teacher.cookie });
        check("/api/v1 alias serves the same API", r.status === 200 && r.data.user.role === "teacher");
        const bearer = teacher.cookie.split("=")[1];
        const res = await fetch(BASE + "/api/me", { headers: { Authorization: `Bearer ${bearer}` } });
        check("Authorization: Bearer token works (Postman)", res.status === 200);
        r = await request("GET", "/");
        const csp = r.headers.get("content-security-policy") || "";
        check("CSP allows React origin to frame pages", csp.includes("frame-ancestors 'self' http://localhost:5173"));
        check("X-Request-Id header present", Boolean(r.headers.get("x-request-id")));
        check("X-Powered-By hidden", !r.headers.get("x-powered-by"));
        r = await request("POST", "/api/assignments", { cookie: teacher.cookie, json: { title: "x".repeat(201), dueDate: due } });
        check("validation errors include field details", r.status === 400 && r.data.errors?.[0]?.field === "title");
        const raw = await fetch(BASE + "/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad json" });
        check("malformed JSON → 400", raw.status === 400);
        const second = await request("POST", "/api/assignments", { cookie: teacher.cookie, json: { title: "Signature test", dueDate: due } });
        const sigUpload = (name, content) => {
            const form = new FormData();
            form.append("assignmentFile", new Blob([content]), name);
            return request("POST", `/api/assignments/${second.data.assignment.id}/upload`, { cookie: student.cookie, form });
        };
        r = await sigUpload("fake.pdf", "MZ this is really an executable");
        check("renamed file with wrong signature → 400", r.status === 400 && /does not match/.test(r.data?.message));
        r = await sigUpload("bin.txt", new Uint8Array([72, 105, 0, 1, 2]));
        check("binary content in .txt → 400", r.status === 400);
        r = await sigUpload("real.pdf", "%PDF-1.4\n%fake but valid header\n");
        check("valid PDF signature accepted → 201", r.status === 201);
        r = await request("GET", `/api/submissions/${r.data?.submission?.id}/download`, { cookie: student.cookie });
        check("student downloads own new-format file", r.status === 200 && r.text.startsWith("%PDF-"));

        console.log("\nErrors & logout");
        r = await request("GET", "/api/does-not-exist", { cookie: student.cookie });
        check("unknown API route → JSON 404", r.status === 404 && r.data?.success === false);
        let limited = false;
        for (let i = 0; i < 25 && !limited; i++) {
            limited = (await login("ghost@test.dev", "x", "student")).status === 429;
        }
        check("login rate limit → 429", limited);
        r = await request("POST", "/api/logout", { cookie: student.cookie });
        check("logout clears cookie", r.status === 200 && /token=;/.test(r.headers.get("set-cookie") || ""));
    } finally {
        child.kill();
        await mongo.stop();
        await fs.rm(uploadDir, { recursive: true, force: true });
    }

    console.log(`\n${passed} passed, ${failures.length} failed`);
    if (failures.length) {
        console.log("\nServer log:\n" + serverLog);
        process.exit(1);
    }
}

main().catch(error => {
    console.error("Smoke test crashed:", error);
    process.exit(1);
});
