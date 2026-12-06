/**
 * Interactive Node.js REPL with the database connected and every model
 * preloaded, for inspecting data while debugging:
 *
 *   npm run repl
 *   > await User.countDocuments({ role: "student" })
 *   > await Course.find().populate("teacherIds", "name").lean()
 *
 * Uses MONGODB_URI from server/.env. Type .exit to quit.
 */
import repl from "node:repl";
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "../src/config/db.js";

const modelFiles = ["User", "Department", "Course", "Enrollment", "Assignment", "Submission",
    "AttendanceSession", "Notification", "AuditLog", "FocusSession", "PlacementProfile"];

await connectDB();
const models = {};
for (const name of modelFiles) Object.assign(models, await import(`../src/models/${name}.js`));

console.log(`Models: ${Object.keys(mongoose.models).join(", ")}\nTop-level await works. Type .exit to quit.`);
const server = repl.start({ prompt: "edutrack> " });
Object.assign(server.context, models, { mongoose });
server.on("exit", async () => {
    await disconnectDB();
    process.exit(0);
});
