/**
 * Generate docs/API.md and the Postman collection + environment from
 * server/docs/endpoints.mjs.   Usage: npm run docs
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { endpoints, ROLES_LEGEND } from "../docs/endpoints.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const docsDir = path.join(root, "docs");
const postmanDir = path.join(docsDir, "postman");

const documented = endpoints.filter(item => !item.postmanOnly);

/* ---------------- API.md ---------------- */

function accessLabel(roles) {
    return roles.map(role => (role === "course-teacher" ? "course teacher" : role)).join(", ");
}

function apiMarkdown() {
    const groups = [];
    for (const item of documented) {
        let group = groups.find(entry => entry.name === item.group);
        if (!group) groups.push(group = { name: item.group, items: [] });
        group.items.push(item);
    }

    const lines = [
        "# EduTrack API reference",
        "",
        "> Generated from `server/docs/endpoints.mjs` by `npm run docs --prefix server`. Do not edit by hand.",
        "",
        `${documented.length} endpoints. Every endpoint is also exercised by \`server/tests/docs.test.js\`.`,
        "",
        "## Conventions",
        "",
        "- **Base URL:** `/api` (also available as `/api/v1`). In development the React app proxies `/api` to `http://localhost:3000`.",
        "- **Authentication:** `POST /api/login` sets an httpOnly `token` cookie (JWT, 7 days). API clients may instead send `Authorization: Bearer <token>`.",
        "  The user's current role and active status are re-checked on every request.",
        "- **Responses:** JSON with `success: true|false`. Errors carry `message`, and validation errors also carry",
        "  `errors: [{ field, message }]`. 500 responses include a `requestId` that matches the server log.",
        "- **Status codes:** 200 OK · 201 Created · 400 validation · 401 not signed in · 403 wrong role · 404 not found *or not visible to you* · 409 conflict · 413 too large · 429 rate limited.",
        "- **Pagination:** list endpoints accept `page` and `limit` and return `pagination: { page, limit, total, totalPages }`.",
        "- **Ids:** every `:id` must be a MongoDB ObjectId (400 otherwise).",
        "",
        "### Access levels",
        "",
        "| Access | Meaning |",
        "|---|---|",
        ...Object.entries(ROLES_LEGEND).map(([key, meaning]) => `| ${key === "course-teacher" ? "course teacher" : key} | ${meaning} |`),
        ""
    ];

    for (const group of groups) {
        lines.push(`## ${group.name}`, "", "| Method | Path | Access | Description |", "|---|---|---|---|");
        for (const item of group.items) {
            const notes = item.notes ? ` ${item.notes}` : "";
            lines.push(`| \`${item.method}\` | \`/api${item.path.replace(/:(\w+)/g, ":$1")}\` | ${accessLabel(item.roles)} | ${item.summary}${notes} |`);
        }
        const withBody = group.items.filter(item => item.body || item.file);
        for (const item of withBody) {
            lines.push("", `**\`${item.method} /api${item.path}\`** request ${item.file ? "(multipart/form-data)" : "body"}:`, "");
            if (item.file) lines.push("```", `${item.file}: <file.pdf | file.docx | file.txt>`, "```");
            else lines.push("```json", JSON.stringify(item.body, null, 2), "```");
        }
        lines.push("");
    }
    return lines.join("\n");
}

/* ---------------- Postman ---------------- */

const PATH_VARIABLES = { date: "today" };

function postmanRequest(item) {
    const segments = item.path.split("/").filter(Boolean)
        .map(segment => (segment.startsWith(":") ? `{{${PATH_VARIABLES[segment.slice(1)] || segment.slice(1)}}}` : segment));
    const query = Object.entries(item.query || {}).map(([key, value]) => ({ key, value: String(value) }));
    const raw = `{{baseUrl}}/${segments.join("/")}${query.length ? `?${query.map(q => `${q.key}=${q.value}`).join("&")}` : ""}`;

    const request = {
        method: item.method,
        header: [],
        url: { raw, host: ["{{baseUrl}}"], path: segments, ...(query.length ? { query } : {}) },
        description: [item.summary, item.notes].filter(Boolean).join("\n\n")
    };

    if (item.file) {
        request.body = { mode: "formdata", formdata: [{ key: item.file, type: "file", src: "sample-submission.txt" }] };
    } else if (item.body) {
        request.header.push({ key: "Content-Type", value: "application/json" });
        request.body = { mode: "raw", raw: JSON.stringify(item.body, null, 2), options: { raw: { language: "json" } } };
    }

    const expected = Number((item.notes || "").match(/returns (\d{3})/i)?.[1]) || null;
    const exec = [
        expected
            ? `pm.test("returns ${expected} (expected in this workflow)", () => pm.response.to.have.status(${expected}));`
            : "pm.test(\"succeeds (2xx)\", () => pm.expect(pm.response.code).to.be.within(200, 299));"
    ];
    for (const [variable, jsonPath] of Object.entries(item.save || {})) {
        exec.push(
            "if (pm.response.code < 300) {",
            `    const value = ${jsonPath.split(".").reduce((expr, key) => `${expr}?.[${/^\d+$/.test(key) ? key : JSON.stringify(key)}]`, "pm.response.json()")};`,
            `    if (value) pm.environment.set(${JSON.stringify(variable)}, value);`,
            "}"
        );
    }

    return {
        name: `${item.method} ${item.path}`,
        event: [{ listen: "test", script: { type: "text/javascript", exec } }],
        request
    };
}

function postmanCollection() {
    const folders = [];
    for (const item of endpoints) {
        const last = folders.at(-1);
        if (!last || last.role !== item.as) {
            folders.push({ role: item.as, items: [] });
        }
        folders.at(-1).items.push(item);
    }

    return {
        info: {
            name: "EduTrack API",
            description: "Workflow collection for the EduTrack API. Run the folders in order with the Collection Runner " +
                "against a database containing the demo data (`npm run seed` or `npm run dev:memory`). Each folder starts " +
                "by signing in; Postman keeps the session cookie. Ids created along the way are stored in the environment.\n\n" +
                "Generated from server/docs/endpoints.mjs. Do not edit by hand.",
            schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
        },
        event: [{
            listen: "prerequest",
            script: {
                type: "text/javascript",
                exec: [
                    "// Dates used by requests: a due date three days ahead, and today's date for attendance.",
                    "pm.environment.set('dueDate', new Date(Date.now() + 3 * 86400000).toISOString());",
                    "pm.environment.set('today', new Date().toISOString().slice(0, 10));"
                ]
            }
        }],
        item: folders.map((folder, index) => ({
            name: `${index + 1}. As ${folder.role}`,
            item: folder.items.map(postmanRequest)
        }))
    };
}

function postmanEnvironment() {
    const values = {
        baseUrl: "http://localhost:3000/api",
        adminEmail: "admin@demo.edutrack",
        teacherEmail: "teacher@demo.edutrack",
        studentEmail: "student@demo.edutrack",
        password: "Demo@12345",
        teacherId: "", studentId: "", newUserId: "", departmentId: "", courseId: "",
        assignmentId: "", submissionId: "", skillId: "", roomId: "", joinCode: "", taskId: "", resourceId: "", notificationId: "", dueDate: "", today: ""
    };
    return {
        name: "EduTrack (local, demo data)",
        values: Object.entries(values).map(([key, value]) => ({ key, value, type: key === "password" ? "secret" : "default", enabled: true }))
    };
}

await fs.mkdir(postmanDir, { recursive: true });
await fs.writeFile(path.join(docsDir, "API.md"), `${apiMarkdown()}\n`);
await fs.writeFile(path.join(postmanDir, "EduTrack.postman_collection.json"), `${JSON.stringify(postmanCollection(), null, 2)}\n`);
await fs.writeFile(path.join(postmanDir, "EduTrack.postman_environment.json"), `${JSON.stringify(postmanEnvironment(), null, 2)}\n`);
await fs.writeFile(path.join(postmanDir, "sample-submission.txt"),
    "Sample submission uploaded by the EduTrack Postman collection.\nStreams process data in chunks instead of loading it all into memory.\n");

console.log(`Wrote docs/API.md (${documented.length} endpoints) and docs/postman/ (${endpoints.length} requests).`);
