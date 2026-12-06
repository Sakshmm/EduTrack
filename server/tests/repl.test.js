import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let mongo;
let uri;

before(async () => {
    mongo = await MongoMemoryServer.create();
    uri = mongo.getUri("repl_test");
    await mongoose.connect(uri);
    await mongoose.connection.collection("users").insertMany([
        { name: "A", email: "a@x.dev", role: "student", password: "x" },
        { name: "B", email: "b@x.dev", role: "student", password: "x" },
        { name: "C", email: "c@x.dev", role: "teacher", password: "x" }
    ]);
    await mongoose.disconnect();
});

after(() => mongo.stop());

describe("npm run repl", () => {
    it("starts a REPL with the database connected and models preloaded", async () => {
        const child = spawn(process.execPath, ["scripts/repl.mjs"], {
            cwd: serverDir,
            env: { ...process.env, MONGODB_URI: uri, NODE_ENV: "test" },
            stdio: ["pipe", "pipe", "pipe"]
        });
        let output = "";
        child.stdout.on("data", chunk => { output += chunk; });
        child.stderr.on("data", chunk => { output += chunk; });

        // Wait for the prompt, then run real queries through the REPL.
        const deadline = Date.now() + 20_000;
        while (!output.includes("edutrack>") && Date.now() < deadline) await new Promise(r => setTimeout(r, 50));
        assert.ok(output.includes("edutrack>"), `REPL prompt not shown:\n${output}`);

        child.stdin.write('await User.countDocuments({ role: "student" })\n');
        child.stdin.write("typeof Course.isTaughtBy\n");
        child.stdin.write(".exit\n");
        await new Promise(resolve => child.on("exit", resolve));

        assert.match(output, /Models: .*User.*Course/);
        assert.match(output, /edutrack> 2\b/, "the student count query should print 2");
        assert.match(output, /'function'/, "Course static methods are available");
    });
});
