import mongoose from "mongoose";

export const ROLES = Object.freeze(["student", "teacher", "admin"]);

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

userSchema.index({ role: 1 });

/** Public profile shape returned by the auth endpoints. */
userSchema.methods.toProfile = function toProfile() {
    return { id: this._id, name: this.name, email: this.email, role: this.role };
};

export const User = mongoose.models.User || mongoose.model("User", userSchema);
