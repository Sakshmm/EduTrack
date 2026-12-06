/**
 * Local development without Atlas or Docker.
 *
 * Starts a throwaway in-memory MongoDB, adds the DEMO dataset
 * (scripts/seed-data.mjs), and runs server.js against it with file
 * watching. All data is lost on exit.
 *
 * Usage:  npm run dev:memory
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { DEMO_PASSWORD, seedDemoData } from "./seed-data.mjs";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri("edutrack_dev");

await mongoose.connect(uri);
const { accounts } = await seedDemoData();
await mongoose.disconnect();

console.log("\n[dev:memory] In-memory MongoDB ready with DEMO data (discarded on exit).");
console.log(`[dev:memory] DEMO accounts (password: ${DEMO_PASSWORD}):`);
for (const email of accounts) console.log(`  - ${email}`);
console.log("");

const child = spawn(process.execPath, ["--watch", "server.js"], {
    cwd: serverDir,
    // Explicit env vars take precedence over server/.env.
    env: { ...process.env, MONGODB_URI: uri, JWT_SECRET: process.env.JWT_SECRET || "dev-memory-secret-dev-memory-secret" },
    stdio: "inherit"
});

async function shutdown() {
    child.kill();
    await mongo.stop();
    process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
child.on("exit", code => {
    if (code) mongo.stop().then(() => process.exit(code));
});
