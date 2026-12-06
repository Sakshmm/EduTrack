import { z } from "zod";
import { ROLES } from "../../models/User.js";

export const loginSchema = z.object({
    email: z.string({ error: "Please enter all required fields." })
        .trim()
        .toLowerCase()
        .min(1, "Please enter all required fields.")
        .max(254),
    password: z.string({ error: "Please enter all required fields." })
        .min(1, "Please enter all required fields.")
        .max(128, "Password is too long."),
    role: z.enum(ROLES, { error: "Please select a valid account type." })
});
