import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import {
    anonymous, createCourseWith, createUser, login, PASSWORD, startTestServer, stopTestServer
} from "./helpers/harness.js";
import { User } from "../src/models/User.js";
import { AuditLog } from "../src/models/AuditLog.js";

let admin, teacher, otherTeacher, student, otherStudent;
let asAdmin, asTeacher, asOtherTeacher, asStudent;

before(async () => {
    await startTestServer();
    admin = await createUser("admin");
    teacher = await createUser("teacher");
    otherTeacher = await createUser("teacher");
    student = await createUser("student");
    otherStudent = await createUser("student");
    [asAdmin, asTeacher, asOtherTeacher, asStudent] = await Promise.all(
        [admin, teacher, otherTeacher, student].map(login)
    );
});

after(stopTestServer);

describe("Departments", () => {
    let departmentId;

    it("admin creates a department", async () => {
        const res = await asAdmin.post("/api/departments").send({ name: "Computer Science", code: "cse" });
        assert.equal(res.status, 201);
        assert.equal(res.body.department.code, "CSE");
        departmentId = res.body.department.id;
    });

    it("rejects duplicates (409) and invalid input (400)", async () => {
        assert.equal((await asAdmin.post("/api/departments").send({ name: "Other", code: "CSE" })).status, 409);
        const bad = await asAdmin.post("/api/departments").send({ name: "X", code: "has space" });
        assert.equal(bad.status, 400);
        assert.ok(bad.body.errors.length >= 1);
    });

    it("teachers and students cannot write; anyone signed in can read", async () => {
        assert.equal((await asTeacher.post("/api/departments").send({ name: "Maths", code: "MAT" })).status, 403);
        assert.equal((await asStudent.delete(`/api/departments/${departmentId}`)).status, 403);
        assert.equal((await anonymous().get("/api/departments")).status, 401);
        const list = await asStudent.get("/api/departments");
        assert.equal(list.status, 200);
        assert.ok(list.body.departments.some(item => item.code === "CSE"));
    });

    it("admin updates without resetting unspecified fields", async () => {
        await asAdmin.patch(`/api/departments/${departmentId}`).send({ description: "Programming and systems" });
        const res = await asAdmin.patch(`/api/departments/${departmentId}`).send({ name: "Computer Science & Eng." });
        assert.equal(res.status, 200);
        assert.equal(res.body.department.description, "Programming and systems");
    });

    it("refuses to delete a department that still has courses", async () => {
        const course = await asAdmin.post("/api/courses").send({ code: "CS101", title: "Intro", departmentId });
        assert.equal(course.status, 201);
        assert.equal((await asAdmin.delete(`/api/departments/${departmentId}`)).status, 409);
        assert.equal((await asAdmin.delete(`/api/courses/${course.body.course.id}`)).status, 200);
        assert.equal((await asAdmin.delete(`/api/departments/${departmentId}`)).status, 200);
    });
});

describe("Courses & enrollments", () => {
    let course, departmentId;

    before(async () => {
        const dept = await asAdmin.post("/api/departments").send({ name: "Information Tech", code: "IT" });
        departmentId = dept.body.department.id;
    });

    it("admin creates a course with a teacher; non-teacher ids are rejected", async () => {
        const bad = await asAdmin.post("/api/courses")
            .send({ code: "IT201", title: "Web Dev", departmentId, teacherIds: [String(student._id)] });
        assert.equal(bad.status, 400);

        const res = await asAdmin.post("/api/courses")
            .send({ code: "it201", title: "Web Development", departmentId, teacherIds: [String(teacher._id)] });
        assert.equal(res.status, 201);
        assert.equal(res.body.course.code, "IT201");
        assert.equal(res.body.course.teachers[0].name, teacher.name);
        course = res.body.course;
    });

    it("only admins create or edit courses", async () => {
        assert.equal((await asTeacher.post("/api/courses").send({ code: "X1", title: "X", departmentId })).status, 403);
        assert.equal((await asTeacher.patch(`/api/courses/${course.id}`).send({ title: "Hacked" })).status, 403);
    });

    it("the course's teacher enrolls students (idempotent)", async () => {
        const res = await asTeacher.post(`/api/courses/${course.id}/enrollments`)
            .send({ studentIds: [String(student._id)] });
        assert.equal(res.status, 201);
        assert.equal(res.body.enrolled, 1);

        const again = await asTeacher.post(`/api/courses/${course.id}/enrollments`)
            .send({ studentIds: [String(student._id)] });
        assert.equal(again.body.alreadyEnrolled, 1);
    });

    it("other teachers cannot see or manage the roster (404); non-students are rejected", async () => {
        assert.equal((await asOtherTeacher.get(`/api/courses/${course.id}/students`)).status, 404);
        assert.equal((await asOtherTeacher.post(`/api/courses/${course.id}/enrollments`)
            .send({ studentIds: [String(otherStudent._id)] })).status, 404);
        assert.equal((await asTeacher.post(`/api/courses/${course.id}/enrollments`)
            .send({ studentIds: [String(otherTeacher._id)] })).status, 400);
        assert.equal((await asStudent.get(`/api/courses/${course.id}/students`)).status, 403);
    });

    it("course lists are scoped by role", async () => {
        const forTeacher = await asTeacher.get("/api/courses");
        assert.deepEqual(forTeacher.body.courses.map(item => item.code), ["IT201"]);
        assert.equal(forTeacher.body.courses[0].studentCount, 1);

        assert.equal((await asOtherTeacher.get("/api/courses")).body.courses.length, 0);
        assert.deepEqual((await asStudent.get("/api/courses")).body.courses.map(item => item.code), ["IT201"]);

        const asOther = await login(otherStudent);
        assert.equal((await asOther.get("/api/courses")).body.courses.length, 0);
        assert.equal((await asOther.get(`/api/courses/${course.id}`)).status, 404);

        const all = await asAdmin.get("/api/courses?limit=1");
        assert.equal(all.body.pagination.limit, 1);
        assert.ok(all.body.pagination.total >= 1);
    });

    it("drop and re-enroll", async () => {
        assert.equal((await asTeacher.delete(`/api/courses/${course.id}/enrollments/${student._id}`)).status, 200);
        assert.equal((await asStudent.get("/api/courses")).body.courses.length, 0);
        const back = await asTeacher.post(`/api/courses/${course.id}/enrollments`).send({ studentIds: [String(student._id)] });
        assert.equal(back.body.reactivated, 1);
        const roster = await asTeacher.get(`/api/courses/${course.id}/students`);
        assert.equal(roster.body.students[0].email, student.email);
    });

    it("a course with enrollments cannot be deleted, only deactivated", async () => {
        assert.equal((await asAdmin.delete(`/api/courses/${course.id}`)).status, 409);
        const res = await asAdmin.patch(`/api/courses/${course.id}`).send({ isActive: false });
        assert.equal(res.body.course.isActive, false);
        assert.equal((await asAdmin.get("/api/courses")).body.courses.some(item => item.id === course.id), false);
        assert.ok((await asAdmin.get("/api/courses?status=inactive")).body.courses.some(item => item.id === course.id));
        await asAdmin.patch(`/api/courses/${course.id}`).send({ isActive: true });
    });
});

describe("Admin: accounts", () => {
    it("creates an account with a hashed password that can sign in", async () => {
        const res = await asAdmin.post("/api/admin/users")
            .send({ name: "New Teacher", email: "New.Teacher@Test.dev", password: "Welcome123", role: "teacher" });
        assert.equal(res.status, 201);
        assert.equal(res.body.user.email, "new.teacher@test.dev");
        assert.equal(res.body.user.password, undefined);

        const stored = await User.findById(res.body.user.id).select("+password");
        assert.ok(await bcrypt.compare("Welcome123", stored.password));

        const loginRes = await anonymous().post("/api/login")
            .send({ email: "new.teacher@test.dev", password: "Welcome123", role: "teacher" });
        assert.equal(loginRes.status, 200);
    });

    it("rejects duplicate emails and weak passwords", async () => {
        assert.equal((await asAdmin.post("/api/admin/users")
            .send({ name: "Dup", email: student.email, password: "Welcome123", role: "student" })).status, 409);
        assert.equal((await asAdmin.post("/api/admin/users")
            .send({ name: "Weak", email: "weak@test.dev", password: "123", role: "student" })).status, 400);
    });

    it("lists users with search, role filter and pagination", async () => {
        const res = await asAdmin.get("/api/admin/users?role=teacher&q=new&limit=5");
        assert.equal(res.status, 200);
        assert.deepEqual(res.body.users.map(user => user.email), ["new.teacher@test.dev"]);
        assert.equal(res.body.pagination.total, 1);
    });

    it("is admin-only", async () => {
        assert.equal((await asTeacher.get("/api/admin/users")).status, 403);
        assert.equal((await asStudent.get("/api/admin/overview")).status, 403);
        assert.equal((await anonymous().get("/api/admin/users")).status, 401);
    });

    it("deactivation ends existing sessions immediately and blocks login", async () => {
        const victim = await createUser("student");
        const session = await login(victim);
        assert.equal((await session.get("/api/me")).status, 200);

        assert.equal((await asAdmin.patch(`/api/admin/users/${victim._id}`).send({ isActive: false })).status, 200);
        assert.equal((await session.get("/api/me")).status, 401);
        assert.equal((await anonymous().post("/api/login")
            .send({ email: victim.email, password: PASSWORD, role: "student" })).status, 403);
    });

    it("role changes apply to existing sessions on the next request", async () => {
        const promoted = await createUser("student");
        const session = await login(promoted);
        await asAdmin.patch(`/api/admin/users/${promoted._id}`).send({ role: "teacher" });
        assert.equal((await session.get("/api/teacher/analytics")).status, 200);
        assert.equal((await session.get("/api/student/productivity")).status, 403);
    });

    it("an admin cannot demote or deactivate themselves", async () => {
        assert.equal((await asAdmin.patch(`/api/admin/users/${admin._id}`).send({ role: "student" })).status, 400);
        assert.equal((await asAdmin.patch(`/api/admin/users/${admin._id}`).send({ isActive: false })).status, 400);
    });

    it("password reset re-hashes the new password", async () => {
        const user = await createUser("student");
        await asAdmin.patch(`/api/admin/users/${user._id}`).send({ password: "BrandNew999" });
        const ok = await anonymous().post("/api/login").send({ email: user.email, password: "BrandNew999", role: "student" });
        assert.equal(ok.status, 200);
    });

    it("records audit entries and reports an overview", async () => {
        const actions = await AuditLog.distinct("action");
        for (const action of ["department.create", "course.create", "enrollment.add", "enrollment.drop", "user.create", "user.update"]) {
            assert.ok(actions.includes(action), `missing audit action ${action}`);
        }
        const logs = await asAdmin.get("/api/admin/audit-logs?action=user.");
        assert.ok(logs.body.logs.every(entry => entry.action.startsWith("user.")));
        assert.equal(logs.body.logs[0].actorName, admin.name);

        const overview = await asAdmin.get("/api/admin/overview");
        assert.equal(overview.status, 200);
        assert.ok(overview.body.overview.users.student.total >= 2);
        assert.ok(overview.body.overview.users.student.inactive >= 1);
        assert.ok(overview.body.recentActivity.length > 0);
    });
});

describe("Directory & legacy accounts", () => {
    it("teachers can search students; students cannot use the directory", async () => {
        const res = await asTeacher.get(`/api/directory/students?q=${encodeURIComponent(student.email)}`);
        assert.equal(res.status, 200);
        assert.deepEqual(Object.keys(res.body.people[0]).sort(), ["email", "id", "name"]);
        assert.equal((await asStudent.get("/api/directory/students")).status, 403);
        assert.equal((await asTeacher.get("/api/directory/teachers")).status, 403);
    });

    it("accounts created before isActive existed can still sign in", async () => {
        const hash = await bcrypt.hash(PASSWORD, 10);
        await mongoose.connection.collection("users").insertOne({
            name: "Old Account", email: "old@test.dev", password: hash, role: "student"
        });
        const session = await login({ email: "old@test.dev", role: "student" });
        assert.equal((await session.get("/api/me")).status, 200);
    });
});
