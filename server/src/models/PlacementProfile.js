import mongoose from "mongoose";

export const SKILL_CATEGORIES = Object.freeze([
    "DSA", "Web Development", "DBMS", "Operating Systems", "Computer Networks", "System Design", "Aptitude", "Soft Skills"
]);

const skillSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: SKILL_CATEGORIES, required: true },
    // Self-assessed: 0 = not started … 5 = interview-ready.
    level: { type: Number, min: 0, max: 5, required: true }
}, { timestamps: true });

const practiceSchema = new mongoose.Schema({
    date: { type: Date, required: true },
    category: { type: String, enum: SKILL_CATEGORIES, required: true },
    problems: { type: Number, min: 0, max: 500, default: 0 },
    minutes: { type: Number, min: 0, max: 1440, default: 0 },
    note: { type: String, trim: true, maxlength: 200, default: "" }
});

export const MAX_PRACTICE_ENTRIES = 500;

/**
 * One placement profile per student. Skills and the practice log are
 * embedded: both are bounded (the log is capped at MAX_PRACTICE_ENTRIES
 * with $slice) and always read together with the profile.
 */
const placementProfileSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    targetRole: { type: String, default: "Full-Stack Developer" },
    weeklyGoal: {
        problems: { type: Number, min: 0, max: 500, default: 20 },
        minutes: { type: Number, min: 0, max: 5000, default: 300 }
    },
    skills: { type: [skillSchema], default: [] },
    practice: { type: [practiceSchema], default: [] }
}, { timestamps: true });

export const PlacementProfile = mongoose.models.PlacementProfile
    || mongoose.model("PlacementProfile", placementProfileSchema);
