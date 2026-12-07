import mongoose from "mongoose";
import bcrypt from "bcrypt";

export const ROLES = Object.freeze(["student", "teacher", "admin"]);

const BCRYPT_ROUNDS = 12;
const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$.{53}$/;

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        maxlength: 254
    },
    // Excluded from every query unless explicitly requested with
    // .select("+password"), so it can never leak through a forgotten projection.
    password: {
        type: String,
        required: true,
        select: false
    },
    role: {
        type: String,
        enum: ROLES,
        required: true
    },
    departmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Department",
        default: null
    },
    // Deactivated accounts cannot sign in and their existing sessions stop
    // working on the next request (see middleware/auth.js).
    isActive: {
        type: Boolean,
        default: true
    },
    // Personal settings (Profile & Settings page).
    preferences: {
        dailyFocusGoalMinutes: { type: Number, min: 10, max: 720, default: 120 }
    }
}, {
    timestamps: true,
    toJSON: {
        virtuals: true,
        transform: (doc, ret) => {
            delete ret.password;
            delete ret.__v;
            return ret;
        }
    }
});

userSchema.index({ role: 1, name: 1 });
userSchema.index({ departmentId: 1 });

/**
 * Mongoose middleware: hash the password whenever it is set or changed.
 * Values that are already bcrypt hashes (e.g. from create-user.js or older
 * records) are stored as-is, so nothing is ever double-hashed.
 */
userSchema.pre("save", async function hashPassword() {
    if (!this.isModified("password") || BCRYPT_HASH.test(this.password)) return;
    this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
});

/** Public profile shape returned by the auth endpoints. */
userSchema.methods.toProfile = function toProfile() {
    return {
        id: this._id,
        name: this.name,
        email: this.email,
        role: this.role,
        departmentId: this.departmentId ?? null,
        preferences: { dailyFocusGoalMinutes: this.preferences?.dailyFocusGoalMinutes ?? 120 }
    };
};

export const User = mongoose.models.User || mongoose.model("User", userSchema);
