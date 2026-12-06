import { Department } from "../../models/Department.js";
import { Course } from "../../models/Course.js";
import { User } from "../../models/User.js";
import { conflict, notFound } from "../../utils/AppError.js";
import { recordAudit } from "../../services/audit.service.js";

export async function listDepartments(req, res) {
    const departments = await Department.find().sort({ name: 1 }).lean();

    // Course counts per department in one aggregation.
    const counts = await Course.aggregate([{ $group: { _id: "$departmentId", courses: { $sum: 1 } } }]);
    const byId = new Map(counts.map(item => [String(item._id), item.courses]));

    res.json({
        success: true,
        departments: departments.map(item => ({ ...item, id: item._id, courseCount: byId.get(String(item._id)) ?? 0 }))
    });
}

export async function createDepartment(req, res) {
    const department = await Department.create(req.body);
    await recordAudit(req, "department.create", "Department", department._id, { code: department.code });
    res.status(201).json({ success: true, message: "Department created.", department });
}

export async function updateDepartment(req, res) {
    const department = await Department.findByIdAndUpdate(req.params.id, req.body, {
        returnDocument: "after",
        runValidators: true
    });
    if (!department) throw notFound("Department not found.");
    await recordAudit(req, "department.update", "Department", department._id, { fields: Object.keys(req.body) });
    res.json({ success: true, message: "Department updated.", department });
}

export async function deleteDepartment(req, res) {
    const department = await Department.findById(req.params.id);
    if (!department) throw notFound("Department not found.");

    const [courses, users] = await Promise.all([
        Course.countDocuments({ departmentId: department._id }),
        User.countDocuments({ departmentId: department._id })
    ]);
    if (courses || users) {
        throw conflict(`This department still has ${courses} course(s) and ${users} user(s). Move them first.`);
    }

    await department.deleteOne();
    await recordAudit(req, "department.delete", "Department", department._id, { code: department.code });
    res.json({ success: true, message: "Department deleted." });
}
