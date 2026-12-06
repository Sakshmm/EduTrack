/**
 * In-process API test harness: the real Express app (createApp) driven by
 * Supertest, backed by a throwaway in-memory MongoDB per test file.
 */
import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDB, disconnectDB } from "../../src/config/db.js";
import { createApp } from "../../src/app.js";
import { User } from "../../src/models/User.js";
import { Department } from "../../src/models/Department.js";
import { Course } from "../../src/models/Course.js";
import { Enrollment } from "../../src/models/Enrollment.js";

export const PASSWORD = "Password123!";

let mongo;
export let app;

export async function startTestServer() {
    mongo = await MongoMemoryServer.create();
    await connectDB(mongo.getUri("edutrack_test"));
    // Build unique/TTL indexes up front so constraint tests are meaningful.
    await Promise.all(Object.values(mongoose.models).map(model => model.syncIndexes()));
    app = createApp();
    return app;
}

export async function stopTestServer() {
    await disconnectDB();
    await mongo?.stop();
}

let counter = 0;

/** Create a user (password hashed by the model's pre-save hook). */
export async function createUser(role, overrides = {}) {
    counter++;
    return User.create({
        name: `${role[0].toUpperCase()}${role.slice(1)} ${counter}`,
        email: `${role}${counter}@test.dev`,
        password: PASSWORD,
        role,
        ...overrides
    });
}

/** A Supertest agent that is logged in as `user` (cookie kept between calls). */
export async function login(user) {
    const agent = request.agent(app);
    const res = await agent.post("/api/login").send({ email: user.email, password: PASSWORD, role: user.role });
    if (res.status !== 200) throw new Error(`Login failed for ${user.email}: ${res.status} ${res.body.message}`);
    return agent;
}

export function anonymous() {
    return request(app);
}

/** A department + course taught by `teacher`, with `students` enrolled. */
export async function createCourseWith({ teacher, students = [], code } = {}) {
    counter++;
    const department = await Department.create({ name: `Department ${counter}`, code: `D${counter}` });
    const course = await Course.create({
        code: code || `C${counter}`,
        title: `Course ${counter}`,
        departmentId: department._id,
        teacherIds: teacher ? [teacher._id] : []
    });
    if (students.length) {
        await Enrollment.insertMany(students.map(student => ({ courseId: course._id, studentId: student._id })));
    }
    return { department, course };
}
