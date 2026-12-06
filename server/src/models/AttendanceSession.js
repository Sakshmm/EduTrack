import mongoose from "mongoose";

export const ATTENDANCE_STATUSES = Object.freeze(["present", "absent", "late", "excused"]);

const recordSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ATTENDANCE_STATUSES, required: true }
}, { _id: false });

/**
 * One class meeting of a course on a calendar day, with every student's
 * mark embedded: a session is always written and read as a whole, and its
 * size is bounded by the course roster.
 */
const attendanceSessionSchema = new mongoose.Schema({
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
    // Calendar day stored as UTC midnight (from a "YYYY-MM-DD" input).
    date: { type: Date, required: true },
    topic: { type: String, trim: true, maxlength: 200, default: "" },
    takenBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    records: { type: [recordSchema], default: [] }
}, { timestamps: true });

// One session per course per day; also serves "sessions of a course by date".
attendanceSessionSchema.index({ courseId: 1, date: -1 }, { unique: true });
// A student's attendance across courses.
attendanceSessionSchema.index({ "records.studentId": 1 });

export const AttendanceSession = mongoose.models.AttendanceSession
    || mongoose.model("AttendanceSession", attendanceSessionSchema);
