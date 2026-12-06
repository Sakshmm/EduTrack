import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 120, unique: true },
    // Short identifier shown in the UI, e.g. "CSE".
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 12, unique: true },
    description: { type: String, default: "", maxlength: 1000 }
}, { timestamps: true });

export const Department = mongoose.models.Department || mongoose.model("Department", departmentSchema);
