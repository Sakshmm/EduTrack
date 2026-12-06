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
    }
}, { timestamps: true });

// Teachers list their own assignments sorted by due date.
assignmentSchema.index({ teacherId: 1, dueDate: 1 });
// Students list all assignments sorted by due date.
assignmentSchema.index({ dueDate: 1 });

export const Assignment = mongoose.models.Assignment || mongoose.model("Assignment", assignmentSchema);
