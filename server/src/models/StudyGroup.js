import mongoose from "mongoose";

export const LIMITS = Object.freeze({ members: 30, tasks: 100, resources: 100 });

const memberSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["owner", "member"], default: "member" },
    joinedAt: { type: Date, default: Date.now }
}, { _id: false });

const taskSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: 200 },
    done: { type: Boolean, default: false },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    dueDate: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    completedAt: { type: Date, default: null }
}, { timestamps: true });

const resourceSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: 200 },
    url: { type: String, trim: true, maxlength: 2000, default: "" },
    note: { type: String, trim: true, maxlength: 5000, default: "" },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

/**
 * A student study room. Members, tasks and resources are embedded: each
 * list is capped (LIMITS), always shown with the room and changed by a
 * handful of people. Discussion messages grow without limit, so they live
 * in their own collection (GroupMessage).
 */
const studyGroupSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", default: null },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    joinCode: { type: String, required: true, unique: true },
    members: { type: [memberSchema], default: [] },
    tasks: { type: [taskSchema], default: [] },
    resources: { type: [resourceSchema], default: [] }
}, { timestamps: true });

// "My rooms": multikey index on member ids.
studyGroupSchema.index({ "members.userId": 1 });

studyGroupSchema.methods.isMember = function isMember(userId) {
    return this.members.some(member => String(member.userId) === String(userId));
};

/** Virtual: share of tasks done (0–100), or null with no tasks. */
studyGroupSchema.virtual("progress").get(function progress() {
    if (!this.tasks?.length) return null;
    return Math.round((this.tasks.filter(task => task.done).length / this.tasks.length) * 100);
});

export const StudyGroup = mongoose.models.StudyGroup || mongoose.model("StudyGroup", studyGroupSchema);

const groupMessageSchema = new mongoose.Schema({
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: "StudyGroup", required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

// Newest messages of a room, and cursor pagination by createdAt.
groupMessageSchema.index({ groupId: 1, createdAt: -1 });

export const GroupMessage = mongoose.models.GroupMessage || mongoose.model("GroupMessage", groupMessageSchema);
