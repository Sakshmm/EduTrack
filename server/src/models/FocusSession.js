import mongoose from "mongoose";

const focusSessionSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    // Minutes.
    duration: { type: Number, required: true, min: 1, max: 600 },
    completedAt: { type: Date, default: Date.now }
}, { timestamps: true });

focusSessionSchema.index({ studentId: 1, completedAt: -1 });

export const FocusSession = mongoose.models.FocusSession || mongoose.model("FocusSession", focusSessionSchema);
