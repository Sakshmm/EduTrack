/**
 * Run the whole service stack locally (no Docker needed):
 *
 *   gateway   http://localhost:8000   single entry point (raw node:http)
 *   api       http://localhost:3000   Express API + legacy pages
 *   realtime  http://localhost:4000   live notifications over SSE
 *   + in-memory MongoDB with the DEMO dataset (discarded on exit)
 *
 * Usage: npm run dev:stack   then  npm run dev:client  (Vite proxies to the gateway)
 * The services share a freshly generated JWT secret and internal key.
 */
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { DEMO_PASSWORD, seedDemoData } from "./seed-data.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(here, "..");
const servicesDir = path.resolve(here, "..", "..", "services");

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri("edutrack_stack");
await mongoose.connect(uri);
const { accounts } = await seedDemoData();
await mongoose.disconnect();

const shared = {
    JWT_SECRET: crypto.randomBytes(32).toString("hex"),
    INTERNAL_API_KEY: crypto.randomBytes(24).toString("hex")
};

const children = [];
function run(name, args, cwd, env) {
    const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...shared, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    const prefix = `[${name}]`.padEnd(11);
    const forward = stream => chunk => {
        for (const line of String(chunk).split(/\r?\n/).filter(Boolean)) stream.write(`${prefix}${line}\n`);
    };
    child.stdout.on("data", forward(process.stdout));
    child.stderr.on("data", forward(process.stderr));
    children.push(child);
}

run("api", ["--watch", "server.js"], serverDir, {
    MONGODB_URI: uri, PORT: "3000", REALTIME_URL: "http://127.0.0.1:4000", TRUST_PROXY: "loopback", CLIENT_ORIGIN: "http://localhost:5173"
});
run("realtime", [path.join(servicesDir, "realtime", "index.mjs")], servicesDir, { REALTIME_PORT: "4000" });
run("gateway", [path.join(servicesDir, "gateway", "index.mjs")], servicesDir, {
    GATEWAY_PORT: "8000", SERVICES: "api=http://127.0.0.1:3000;realtime=http://127.0.0.1:4000", HEALTH_INTERVAL_MS: "2000"
});

console.log("\n[dev:stack] gateway http://localhost:8000 → api :3000, realtime :4000 (demo data, in-memory)");
console.log(`[dev:stack] DEMO accounts (password ${DEMO_PASSWORD}): ${accounts.join(", ")}`);
console.log("[dev:stack] Start the React app with: npm run dev:client\n");

async function shutdown() {
    for (const child of children) child.kill();
    await mongo.stop();
    process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
