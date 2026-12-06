import "./helpers/env.js";
import { objects, requests, stopFakeS3 } from "./helpers/fakeS3.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createCourseWith, createUser, login, startTestServer, stopTestServer } from "./helpers/harness.js";
import { storage, UPLOAD_DIR } from "../src/services/storage.service.js";

let asTeacher, asStudent, assignmentId;

before(async () => {
    await startTestServer();
    const [teacher, student] = await Promise.all([createUser("teacher"), createUser("student")]);
    const { course } = await createCourseWith({ teacher, students: [student] });
    [asTeacher, asStudent] = await Promise.all([login(teacher), login(student)]);
    const res = await asTeacher.post("/api/assignments")
        .send({ title: "Cloud upload", dueDate: new Date(Date.now() + 864e5).toISOString(), courseId: String(course._id) });
    assignmentId = res.body.assignment.id;
});

after(async () => {
    await stopTestServer();
    await stopFakeS3();
});

describe("S3-compatible storage driver (AWS SDK against a local S3 protocol server)", () => {
    let submissionId;

    it("is selected by STORAGE_DRIVER=s3", () => {
        assert.equal(storage.name, "s3");
    });

    it("uploads go to the object store and the local staging copy is removed", async () => {
        const res = await asStudent.post(`/api/assignments/${assignmentId}/upload`)
            .attach("assignmentFile", Buffer.from("version one in the cloud"), "cloud.txt");
        assert.equal(res.status, 201, JSON.stringify(res.body));
        submissionId = res.body.submission.id;

        const keys = [...objects.keys()];
        assert.equal(keys.length, 1);
        assert.match(keys[0], /^edutrack-test\/submissions\/\d+-[a-f0-9]+\.txt$/);
        assert.equal(objects.get(keys[0]).toString(), "version one in the cloud");
        assert.deepEqual(fs.readdirSync(UPLOAD_DIR), [], "no local copy is left behind");
    });

    it("downloads stream back from the object store, including earlier versions", async () => {
        await asStudent.post(`/api/submissions/${submissionId}/resubmit`)
            .attach("assignmentFile", Buffer.from("version two in the cloud"), "cloud-v2.txt");
        assert.equal(objects.size, 2);

        const current = await asTeacher.get(`/api/submissions/${submissionId}/download`);
        assert.equal(current.status, 200);
        assert.equal(current.text, "version two in the cloud");
        assert.match(current.headers["content-disposition"], /cloud-v2\.txt/);

        const first = await asTeacher.get(`/api/submissions/${submissionId}/download?attempt=1`);
        assert.equal(first.text, "version one in the cloud");
        assert.ok(requests.some(entry => entry.startsWith("GET edutrack-test/submissions/")));
    });

    it("a missing object returns 404 instead of crashing", async () => {
        objects.clear();
        const res = await asTeacher.get(`/api/submissions/${submissionId}/download`);
        assert.equal(res.status, 404);
    });
});
