import { z } from "zod";

export const createAssignmentSchema = z.object({
    title: z.string({ error: "Title and due date are required." })
        .trim()
        .min(1, "Title and due date are required.")
        .max(200, "Title cannot exceed 200 characters."),
    description: z.string().trim().max(5000, "Description cannot exceed 5000 characters.").default(""),
    dueDate: z.coerce.date({ error: "Title and due date are required." })
});
