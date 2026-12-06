import mongoose from "mongoose";

export const SUBMISSION_STATUSES = Object.freeze(["Submitted", "Late", "Reviewed"]);

const submissionSchema = new mongoose.Schema({
    assignmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Assignment",
        required: true
    },
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    submittedAt: { type: Date, default: Date.now },
    status: {
        type: String,
        enum: SUBMISSION_STATUSES,
        default: "Submitted"
    },
    feedback: { type: String, default: "", maxlength: 2000 },
    fileName: { type: String, default: "" },
    // Older records store an absolute path; newer ones store only the
    // generated file name. See services/storage.service.js.
    filePath: { type: String, default: "" },
    extractedText: { type: String, default: "" }
}, { timestamps: true });

// One submission per student per assignment; also serves lookups by assignment.
submissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });
// "My submissions" for a student.
submissionSchema.index({ studentId: 1, submittedAt: -1 });

export const Submission = mongoose.models.Submission || mongoose.model("Submission", submissionSchema);
