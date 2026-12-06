
import Assignment from "../models/Assignment.js";

export async function createAssignment(req, res) {
    try {
        const { title, description, dueDate } = req.body;

        if (!title || !dueDate) {
            return res.status(400).json({
                success: false,
                message: "Title and due date are required."
            });
        }

        const assignment = await Assignment.create({
            title,
            description,
            dueDate,
            teacherId: req.user.id
        });

        res.status(201).json({
            success: true,
            message: "Assignment created successfully.",
            assignment
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to create assignment."
        });
    }
}

export async function getAssignments(req, res) {
    try {
        const filter = req.user.role === "teacher"
            ? { teacherId: req.user.id }
            : {};

        const assignments = await Assignment.find(filter)
            .sort({ dueDate: 1 });

        res.json({
            success: true,
            assignments
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to fetch assignments."
        });
    }
}
