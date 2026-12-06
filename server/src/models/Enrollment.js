import mongoose from "mongoose";

export const ENROLLMENT_STATUSES = Object.freeze(["active", "dropped"]);

/**
 * Student ↔ Course (many-to-many) as its own collection.
 *
 * Dropping a student keeps the document (status "dropped") so their
 * submissions and attendance history still make sense.
 */
const enrollmentSchema = new mongoose.Schema({
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ENROLLMENT_STATUSES, default: "active" },
    enrolledAt: { type: Date, default: Date.now }
}, { timestamps: true });

// A student is enrolled in a course at most once (also serves roster lookups).
enrollmentSchema.index({ courseId: 1, studentId: 1 }, { unique: true });
// "Which courses is this student in?"
enrollmentSchema.index({ studentId: 1, status: 1 });

export const Enrollment = mongoose.models.Enrollment || mongoose.model("Enrollment", enrollmentSchema);
