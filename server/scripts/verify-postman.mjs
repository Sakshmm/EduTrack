/**
 * Replays docs/postman/EduTrack.postman_collection.json against the real
 * app (in-memory MongoDB + demo seed), the way Postman's Collection Runner
 * would: environment variables, {{$timestamp}}/{{$randomInt}}, the
 * collection pre-request script's dates, one cookie session, multipart
 * uploads, each request's expected status, and pm.environment.set captures.
 *
 * Usage: npm run verify:postman   (no third-party runner needed)
 * You can also run the collection in Postman or with Newman.
 */
process.env.NODE_ENV ??= "test";
process.env.MONGODB_URI ??= "mongodb://127.0.0.1:1/unused";
process.env.JWT_SECRET ??= "verify-postman-secret-verify-postman";
process.env.LOGIN_RATE_LIMIT = "10000";

import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { MongoMemoryServer } from "mongodb-memory-server";

const postmanDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "docs", "postman");
process.env.UPLOAD_DIR = await fs.mkdtemp(path.join(os.tmpdir(), "edutrack-postman-"));

const { connectDB, disconnectDB } = await import("../src/config/db.js");
const { createApp } = await import("../src/app.js");
const { seedDemoData } = await import("./seed-data.mjs");

const collection = JSON.parse(await fs.readFile(path.join(postmanDir, "EduTrack.postman_collection.json"), "utf8"));
const environment = JSON.parse(await fs.readFile(path.join(postmanDir, "EduTrack.postman_environment.json"), "utf8"));

const mongo = await MongoMemoryServer.create();
await connectDB(mongo.getUri("postman"));
await seedDemoData();
const server = createApp().listen(0);
const port = server.address().port;

const vars = Object.fromEntries(environment.values.map(item => [item.key, item.value]));
vars.baseUrl = `http://127.0.0.1:${port}/api`;
// The collection-level pre-request script sets these.
vars.dueDate = new Date(Date.now() + 3 * 86400000).toISOString();
vars.today = new Date().toISOString().slice(0, 10);

const substitute = text => text
    .replace(/\{\{\$timestamp\}\}/g, () => String(Math.floor(Date.now() / 1000)))
    .replace(/\{\{\$randomInt\}\}/g, () => String(Math.floor(Math.random() * 1000)))
    .replace(/\{\{(\w+)\}\}/g, (match, name) => (name in vars ? vars[name] : match));

let cookie = "";
let passed = 0;
const failures = [];

try {
    for (const folder of collection.item) {
        console.log(`\n${folder.name}`);
        for (const entry of folder.item) {
            const { request } = entry;
            const url = substitute(request.url.raw);
            const headers = Object.fromEntries(request.header.map(header => [header.key, substitute(header.value)]));
            if (cookie) headers.Cookie = cookie;

            let body;
            if (request.body?.mode === "raw") body = substitute(request.body.raw);
            if (request.body?.mode === "formdata") {
                body = new FormData();
                for (const field of request.body.formdata) {
                    const content = await fs.readFile(path.join(postmanDir, field.src));
                    body.append(field.key, new Blob([content], { type: "text/plain" }), field.src);
                }
            }

            const res = await fetch(url, { method: request.method, headers, body });
            const setCookie = res.headers.get("set-cookie");
            if (setCookie) cookie = setCookie.split(";")[0];
            const text = await res.text();
            let json = null;
            try { json = JSON.parse(text); } catch { /* file download */ }

            const script = entry.event.find(event => event.listen === "test").script.exec.join("\n");
            const expected = Number(script.match(/have\.status\((\d{3})\)/)?.[1]) || null;
            const ok = expected ? res.status === expected : res.status >= 200 && res.status < 300;

            for (const [, expression, variable] of script.matchAll(/const value = (.+);\n\s+if \(value\) pm\.environment\.set\("(\w+)", value\);/g)) {
                if (res.status < 300 && json) {
                    const value = new Function("json", `return ${expression.replace("pm.response.json()", "json")}`)(json);
                    if (value) vars[variable] = String(value);
                }
            }

            const label = `${request.method} ${url.replace(vars.baseUrl, "")}`;
            if (ok) {
                passed++;
                console.log(`  ✔ ${res.status} ${entry.name}`);
            } else {
                failures.push(label);
                console.log(`  ✘ ${res.status} ${label}${expected ? ` (expected ${expected})` : ""}: ${json?.message ?? text.slice(0, 120)}`);
            }
        }
    }
} finally {
    server.close();
    await disconnectDB();
    await mongo.stop();
    await fs.rm(process.env.UPLOAD_DIR, { recursive: true, force: true });
}

console.log(`\n${passed} requests passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
