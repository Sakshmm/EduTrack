/**
 * DEMO data for local development, screenshots and API testing.
 *
 * Everything created here is clearly fake: names are labelled "(Demo)" and
 * every email ends in @demo.edutrack. The seed only ever ADDS documents and
 * refuses to run if demo accounts already exist, so it can never overwrite
 * or delete real data.
 */
import mongoose from "mongoose";
import bcrypt from "bcrypt";

export const DEMO_PASSWORD = "Demo@12345";
export const DEMO_DOMAIN = "demo.edutrack";

const DAY = 86_400_000;
const at = (days, hour = 23, minute = 59) => {
    const date = new Date(Date.now() + days * DAY);
    date.setUTCHours(hour, minute, 0, 0);
    return date;
};
const day = days => new Date(new Date(Date.now() + days * DAY).toISOString().slice(0, 10) + "T00:00:00.000Z");

export async function seedDemoData(db = mongoose.connection.db) {
    const users = db.collection("users");
    if (await users.findOne({ email: { $regex: `@${DEMO_DOMAIN.replace(".", "\\.")}$` } })) {
        return { skipped: true, reason: "Demo data already present." };
    }

    const password = await bcrypt.hash(DEMO_PASSWORD, 12);
    const now = new Date();
    const person = (name, email, role, departmentId = null) =>
        ({ name: `${name} (Demo)`, email: `${email}@${DEMO_DOMAIN}`, password, role, departmentId, isActive: true, createdAt: now, updatedAt: now });

    const { insertedIds: dept } = await db.collection("departments").insertMany([
        { name: "Computer Science (Demo)", code: "CSE-D", description: "Demo department", createdAt: now, updatedAt: now },
        { name: "Information Technology (Demo)", code: "IT-D", description: "Demo department", createdAt: now, updatedAt: now }
    ]);

    const { insertedIds: u } = await users.insertMany([
        person("Admin", "admin", "admin"),
        person("Priya Sharma", "teacher", "teacher", dept[0]),
        person("Rahul Verma", "teacher2", "teacher", dept[1]),
        person("Aarav Patel", "student", "student", dept[0]),
        person("Diya Nair", "student2", "student", dept[0]),
        person("Kabir Singh", "student3", "student", dept[0]),
        person("Meera Iyer", "student4", "student", dept[1])
    ]);
    const [, priya, rahul, aarav, diya, kabir, meera] = Object.values(u);

    const { insertedIds: c } = await db.collection("courses").insertMany([
        { code: "CS301-D", title: "Node.js & Express", description: "Server-side JavaScript.", departmentId: dept[0], teacherIds: [priya], credits: 4, semester: "Semester 5", isActive: true, createdAt: now, updatedAt: now },
        { code: "CS302-D", title: "MongoDB & Mongoose", description: "Document databases.", departmentId: dept[0], teacherIds: [priya], credits: 3, semester: "Semester 5", isActive: true, createdAt: now, updatedAt: now },
        { code: "IT310-D", title: "React Fundamentals", description: "Component-based UIs.", departmentId: dept[1], teacherIds: [rahul], credits: 4, semester: "Semester 5", isActive: true, createdAt: now, updatedAt: now }
    ]);
    const [node, mongo, react] = Object.values(c);

    const enroll = (courseId, studentId) => ({ courseId, studentId, status: "active", enrolledAt: now, createdAt: now, updatedAt: now });
    await db.collection("enrollments").insertMany([
        enroll(node, aarav), enroll(node, diya), enroll(node, kabir),
        enroll(mongo, aarav), enroll(mongo, diya),
        enroll(react, aarav), enroll(react, meera)
    ]);

    const assignment = (title, courseId, teacherId, dueDate, extra = {}) =>
        ({ title, description: `${title}: demo assignment.`, courseId, teacherId, dueDate, maxMarks: 100, allowLateSubmissions: true, createdAt: now, updatedAt: now, ...extra });
    const { insertedIds: a } = await db.collection("assignments").insertMany([
        assignment("Event loop essay", node, priya, at(-5)),
        assignment("Build a REST API with Express", node, priya, at(1)),
        assignment("Streams & buffers lab", node, priya, at(9)),
        assignment("Schema design exercise", mongo, priya, at(3), { maxMarks: 50 }),
        assignment("Aggregation pipeline quiz", mongo, priya, at(-2), { allowLateSubmissions: false }),
        assignment("Custom hooks mini-project", react, rahul, at(6))
    ]);
    const [essay, rest, , schema, aggregation] = Object.values(a);

    const submission = (assignmentId, studentId, submittedAt, extra = {}) =>
        ({ assignmentId, studentId, submittedAt, status: "Submitted", feedback: "", fileName: "", filePath: "", extractedText: "", attempt: 1, history: [], createdAt: submittedAt, updatedAt: submittedAt, ...extra });
    await db.collection("submissions").insertMany([
        submission(essay, aarav, at(-6, 18), {
            status: "Reviewed", feedback: "Clear explanation of the phases. Add a diagram next time.",
            grade: { score: 86, maxScore: 100, gradedBy: priya, gradedAt: at(-4, 10) }
        }),
        submission(essay, diya, at(-4, 9), { status: "Late" }),
        submission(aggregation, aarav, at(-3, 20), {
            status: "Reviewed", feedback: "Good use of $group.",
            grade: { score: 92, maxScore: 100, gradedBy: priya, gradedAt: at(-1, 10) }
        }),
        submission(schema, diya, at(-1, 15)),
        submission(rest, aarav, at(-1, 21))
    ]);

    const session = (courseId, offset, topic, marks) => ({
        courseId, date: day(offset), topic, takenBy: priya, createdAt: now, updatedAt: now,
        records: marks.map(([studentId, status]) => ({ studentId, status }))
    });
    await db.collection("attendancesessions").insertMany([
        session(node, -7, "Event loop", [[aarav, "present"], [diya, "present"], [kabir, "absent"]]),
        session(node, -5, "Modules", [[aarav, "present"], [diya, "late"], [kabir, "absent"]]),
        session(node, -3, "Streams", [[aarav, "present"], [diya, "present"], [kabir, "excused"]]),
        session(mongo, -4, "Schemas", [[aarav, "present"], [diya, "absent"]])
    ]);

    await db.collection("notifications").insertMany([
        { userId: aarav, type: "submission.graded", title: "Graded: Event loop essay (86/100)", message: "Clear explanation of the phases.", link: "/student/assignments", readAt: null, createdAt: at(-4, 10) },
        { userId: aarav, type: "assignment.created", title: "CS301-D: New assignment: Streams & buffers lab", message: "Demo notification.", link: "/student/assignments", readAt: null, createdAt: at(-2, 9) },
        { userId: priya, type: "submission.received", title: "New submission: Build a REST API with Express", message: "Aarav Patel (Demo) submitted.", link: "/teacher/grading", readAt: null, createdAt: at(-1, 21) }
    ]);

    return {
        skipped: false,
        accounts: ["admin", "teacher", "teacher2", "student", "student2", "student3", "student4"].map(name => `${name}@${DEMO_DOMAIN}`)
    };
}
