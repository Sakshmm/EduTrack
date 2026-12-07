/**
 * API for browser end-to-end tests: the real app on an in-memory MongoDB
 * with the DEMO dataset, on E2E_API_PORT (default 3100). Started by
 * client/playwright.config.js; all data is discarded on exit.
 */
process.env.NODE_ENV ??= "test";
process.env.MONGODB_URI ??= "mongodb://127.0.0.1:1/unused";
process.env.JWT_SECRET ??= "e2e-secret-e2e-secret-e2e-secret-e2e";
process.env.LOGIN_RATE_LIMIT = "10000";
process.env.CLIENT_ORIGIN ??= "http://localhost:5174";

import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "edutrack-e2e-"));

const { connectDB } = await import("../src/config/db.js");
const { createApp } = await import("../src/app.js");
const { seedDemoData } = await import("./seed-data.mjs");

const mongo = await MongoMemoryServer.create();
await connectDB(mongo.getUri("edutrack_e2e"));
await Promise.all(Object.values(mongoose.models).map(model => model.syncIndexes()));
await seedDemoData();

const port = Number(process.env.E2E_API_PORT || 3100);
const server = createApp().listen(port, () => console.log(`[e2e] API with demo data on http://localhost:${port}`));

async function shutdown() {
    server.close();
    await mongoose.disconnect();
    await mongo.stop();
    fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
    process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
