/**
 * Minimal people lookup for pickers (e.g. a teacher enrolling students).
 * Returns only id, name and email, active accounts only, at most 20 rows.
 */
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { User } from "../../models/User.js";
import { escapeRegex } from "../../utils/pagination.js";

const router = Router();
const searchQuery = z.object({ q: z.string().trim().max(100).default("") });

function search(role) {
    return async (req, res) => {
        const { q } = req.validatedQuery;
        const filter = { role, isActive: { $ne: false } };
        if (q) {
            const pattern = new RegExp(escapeRegex(q), "i");
            filter.$or = [{ name: pattern }, { email: pattern }];
        }
        const people = await User.find(filter).select("name email").sort({ name: 1 }).limit(20).lean();
        res.json({ success: true, people: people.map(person => ({ id: person._id, name: person.name, email: person.email })) });
    };
}

router.use(requireAuth);
router.get("/students", requireRole("teacher", "admin"), validate({ query: searchQuery }), search("student"));
router.get("/teachers", requireRole("admin"), validate({ query: searchQuery }), search("teacher"));

export default router;
