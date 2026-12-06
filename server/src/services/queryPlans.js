/**
 * The hottest queries in the app, in one place, so the performance script
 * and the index regression test analyse exactly what the code runs.
 * Each returns a cursor-like query on the raw collection.
 */
export const HOT_QUERIES = [
    {
        name: "Teacher opens an assignment's submissions",
        collection: "submissions",
        index: "{ assignmentId: 1, studentId: 1 } (unique)",
        build: (db, ids) => db.collection("submissions").find({ assignmentId: ids.assignmentId })
    },
    {
        name: "Student lists own submissions, newest first",
        collection: "submissions",
        index: "{ studentId: 1, submittedAt: -1 }",
        build: (db, ids) => db.collection("submissions").find({ studentId: ids.studentId }).sort({ submittedAt: -1 })
    },
    {
        name: "Teacher's assignments by due date",
        collection: "assignments",
        index: "{ teacherId: 1, dueDate: 1 }",
        build: (db, ids) => db.collection("assignments").find({ teacherId: ids.teacherId }).sort({ dueDate: 1 })
    },
    {
        name: "Course assignments by due date (student view)",
        collection: "assignments",
        index: "{ courseId: 1, dueDate: 1 }",
        build: (db, ids) => db.collection("assignments").find({ courseId: ids.courseId }).sort({ dueDate: 1 })
    },
    {
        name: "Unread notifications inbox",
        collection: "notifications",
        index: "{ userId: 1, readAt: 1, createdAt: -1 }",
        build: (db, ids) => db.collection("notifications").find({ userId: ids.studentId, readAt: null }).sort({ createdAt: -1 }).limit(20)
    }
];

/** First stage names in a winning plan (e.g. ["LIMIT", "FETCH", "IXSCAN"]). */
export function planStages(plan) {
    const stages = [];
    let node = plan;
    while (node) {
        stages.push(node.stage);
        node = node.inputStage ?? node.inputStages?.[0];
    }
    return stages;
}
