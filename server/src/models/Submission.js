import mongoose from "mongoose";

export const SUBMISSION_STATUSES = Object.freeze(["Submitted", "Late", "Reviewed"]);

/**
 * Earlier versions of a resubmitted file. Embedded because the list is
 * small (bounded by MAX_ATTEMPTS), only ever read with its submission, and
 * must be updated atomically with it.
 */
const versionSchema = new mongoose.Schema({
    attempt: { type: Number, required: true },
    fileName: { type: String, default: "" },
    filePath: { type: String, default: "" },
    status: { type: String, enum: SUBMISSION_STATUSES },
    submittedAt: { type: Date, required: true }
}, { _id: false });

/** Embedded: one grade per submission, always read together with it. */
const gradeSchema = new mongoose.Schema({
    score: { type: Number, required: true, min: 0 },
    maxScore: { type: Number, required: true, min: 1 },
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    gradedAt: { type: Date, default: Date.now }
}, { _id: false });

export const MAX_ATTEMPTS = 5;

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
    extractedText: { type: String, default: "" },
    attempt: { type: Number, default: 1, min: 1, max: MAX_ATTEMPTS },
    history: { type: [versionSchema], default: [] },
    grade: { type: gradeSchema, default: undefined }
}, { timestamps: true });

// One submission per student per assignment; also serves lookups by assignment.
submissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });
// "My submissions" for a student.
submissionSchema.index({ studentId: 1, submittedAt: -1 });

/** Virtual: grade as a percentage, or null when ungraded. */
submissionSchema.virtual("percentage").get(function percentage() {
    return this.grade ? Math.round((this.grade.score / this.grade.maxScore) * 1000) / 10 : null;
});

/**
 * Locked once a teacher has reviewed or graded it: from then on the file
 * the grade refers to must not change.
 */
submissionSchema.methods.isLocked = function isLocked() {
    return this.status === "Reviewed" || Boolean(this.grade);
};

export const Submission = mongoose.models.Submission || mongoose.model("Submission", submissionSchema);
