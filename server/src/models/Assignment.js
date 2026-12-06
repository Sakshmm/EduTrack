import mongoose from "mongoose";

const assignmentSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200
    },
    description: {
        type: String,
        default: "",
        maxlength: 5000
    },
    dueDate: {
        type: Date,
        required: true
    },
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    // Optional for backward compatibility: assignments created before
    // courses existed (or by the original teacher dashboard) have no course
    // and are visible to students of any course their teacher teaches.
    // See services/access.service.js.
    courseId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Course",
        default: null
    },
    maxMarks: {
        type: Number,
        min: 1,
        max: 1000,
        default: 100
    },
    allowLateSubmissions: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

// Teachers list their own assignments sorted by due date.
assignmentSchema.index({ teacherId: 1, dueDate: 1 });
// Students list the assignments of their courses sorted by due date.
assignmentSchema.index({ courseId: 1, dueDate: 1 });
assignmentSchema.index({ dueDate: 1 });

/** Virtual: has the deadline passed? (included in JSON output) */
assignmentSchema.virtual("isOverdue").get(function isOverdue() {
    return this.dueDate ? this.dueDate.getTime() < Date.now() : false;
});

export const Assignment = mongoose.models.Assignment || mongoose.model("Assignment", assignmentSchema);
