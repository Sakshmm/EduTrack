import mongoose from "mongoose";

/**
 * A course belongs to one department and is taught by one or more teachers.
 *
 * teacherIds is an embedded array of references: it is small (a handful of
 * teachers), always read together with the course, and queried with an
 * index ("which courses does this teacher teach?"). Students are NOT
 * embedded: that list is unbounded and lives in the Enrollment collection.
 */
const courseSchema = new mongoose.Schema({
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", maxlength: 2000 },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", required: true },
    teacherIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    credits: { type: Number, min: 0, max: 30, default: 3 },
    semester: { type: String, trim: true, maxlength: 40, default: "" },
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

courseSchema.index({ teacherIds: 1 });
courseSchema.index({ departmentId: 1, code: 1 });

/** Static: does this user teach the course? */
courseSchema.statics.isTaughtBy = async function isTaughtBy(courseId, teacherId) {
    return Boolean(await this.exists({ _id: courseId, teacherIds: teacherId }));
};

export const Course = mongoose.models.Course || mongoose.model("Course", courseSchema);
