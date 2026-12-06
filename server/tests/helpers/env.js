/**
 * Test environment. Must be the FIRST import of every test file: ES modules
 * evaluate imports in order, and src/config/env.js reads process.env when
 * it is first imported.
 */
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "edutrack-test-uploads-"));

Object.assign(process.env, {
    NODE_ENV: "test",
    // The harness connects to an in-memory server itself; this only has to be non-empty.
    MONGODB_URI: "mongodb://127.0.0.1:1/unused",
    JWT_SECRET: "test-secret-test-secret-test-secret",
    CLIENT_ORIGIN: "http://localhost:5173",
    LOGIN_RATE_LIMIT: "10000",
    UPLOAD_DIR: uploadDir
});

process.on("exit", () => fs.rmSync(uploadDir, { recursive: true, force: true }));
