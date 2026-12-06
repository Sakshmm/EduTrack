/**
 * Local development without Atlas or Docker.
 *
 * Starts a throwaway in-memory MongoDB, seeds DEMO accounts, and runs
 * server.js against it with file watching. All data is lost on exit.
 *
 * Usage:  npm run dev:memory
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import bcrypt from "bcrypt";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEMO_PASSWORD = "Demo@12345";
const DEMO_USERS = [
    { name: "Demo Teacher", email: "teacher@demo.edutrack", role: "teacher" },
    { name: "Demo Student", email: "student@demo.edutrack", role: "student" }
];

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri("edutrack_dev");

await mongoose.connect(uri);
const password = await bcrypt.hash(DEMO_PASSWORD, 12);
await mongoose.connection.collection("users").insertMany(
    DEMO_USERS.map(user => ({ ...user, password, createdAt: new Date(), updatedAt: new Date() }))
);
await mongoose.disconnect();

console.log("\n[dev:memory] In-memory MongoDB ready (data is discarded on exit).");
console.log("[dev:memory] DEMO accounts (password: " + DEMO_PASSWORD + "):");
for (const user of DEMO_USERS) console.log(`  - ${user.role.padEnd(7)} ${user.email}`);
console.log("");

const child = spawn(process.execPath, ["--watch", "server.js"], {
    cwd: serverDir,
    // Explicit env vars take precedence over server/.env.
    env: { ...process.env, MONGODB_URI: uri, JWT_SECRET: process.env.JWT_SECRET || "dev-memory-secret" },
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
