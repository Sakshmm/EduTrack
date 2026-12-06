/**
 * Placement readiness tracker (students only, own profile only).
 *   GET    /api/placement               profile + readiness report + weekly progress
 *   PUT    /api/placement               target role, weekly goal
 *   POST   /api/placement/skills        add a skill
 *   PATCH  /api/placement/skills/:id    update a skill
 *   DELETE /api/placement/skills/:id
 *   POST   /api/placement/practice      log practice
 *   DELETE /api/placement/practice/:id
 */
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectIdParam } from "../../middleware/validate.js";
import { notFound } from "../../utils/AppError.js";
import { MAX_PRACTICE_ENTRIES, PlacementProfile, SKILL_CATEGORIES } from "../../models/PlacementProfile.js";
import { practiceProgress, readinessReport, ROLES } from "../../services/placement.service.js";

const router = Router();

const category = z.enum(SKILL_CATEGORIES, { error: "Choose a valid category." });
const level = z.coerce.number().int().min(0, "Level must be 0–5.").max(5, "Level must be 0–5.");

const profileSchema = z.object({
    targetRole: z.enum(ROLES, { error: "Choose a valid target role." }).optional(),
    weeklyGoal: z.object({
        problems: z.coerce.number().int().min(0).max(500),
        minutes: z.coerce.number().int().min(0).max(5000)
    }).optional()
});
const skillSchema = z.object({ name: z.string().trim().min(1, "Enter a skill name.").max(80), category, level });
const skillUpdateSchema = z.object({ name: z.string().trim().min(1).max(80).optional(), level: level.optional() });
const practiceSchema = z.object({
    category,
    problems: z.coerce.number().int().min(0).max(500).default(0),
    minutes: z.coerce.number().int().min(0).max(1440).default(0),
    note: z.string().trim().max(200).default(""),
    date: z.coerce.date().optional()
}).refine(body => body.problems > 0 || body.minutes > 0, "Log at least one problem or some minutes.");

async function loadProfile(studentId) {
    return (await PlacementProfile.findOne({ studentId }))
        ?? PlacementProfile.create({ studentId });
}

function present(profile) {
    const practice = [...profile.practice].sort((a, b) => b.date - a.date);
    return {
        success: true,
        roles: ROLES,
        categories: SKILL_CATEGORIES,
        profile: {
            targetRole: profile.targetRole,
            weeklyGoal: profile.weeklyGoal,
            skills: profile.skills.map(skill => ({ id: skill._id, name: skill.name, category: skill.category, level: skill.level })),
            recentPractice: practice.slice(0, 15).map(item => ({
                id: item._id, date: item.date, category: item.category, problems: item.problems, minutes: item.minutes, note: item.note
            }))
        },
        report: readinessReport(profile.skills, profile.targetRole),
        progress: practiceProgress(profile.practice, profile.weeklyGoal)
    };
}

router.param("id", objectIdParam);
router.use(requireAuth, requireRole("student"));

router.get("/", async (req, res) => res.json(present(await loadProfile(req.user.id))));

router.put("/", validate({ body: profileSchema }), async (req, res) => {
    const profile = await loadProfile(req.user.id);
    if (req.body.targetRole) profile.targetRole = req.body.targetRole;
    if (req.body.weeklyGoal) profile.weeklyGoal = req.body.weeklyGoal;
    await profile.save();
    res.json(present(profile));
});

router.post("/skills", validate({ body: skillSchema }), async (req, res) => {
    const profile = await loadProfile(req.user.id);
    profile.skills.push(req.body);
    await profile.save();
    res.status(201).json(present(profile));
});

router.patch("/skills/:id", validate({ body: skillUpdateSchema }), async (req, res) => {
    const profile = await loadProfile(req.user.id);
    const skill = profile.skills.id(req.params.id);
    if (!skill) throw notFound("Skill not found.");
    if (req.body.name !== undefined) skill.name = req.body.name;
    if (req.body.level !== undefined) skill.level = req.body.level;
    await profile.save();
    res.json(present(profile));
});

router.delete("/skills/:id", async (req, res) => {
    const profile = await loadProfile(req.user.id);
    const skill = profile.skills.id(req.params.id);
    if (!skill) throw notFound("Skill not found.");
    skill.deleteOne();
    await profile.save();
    res.json(present(profile));
});

router.post("/practice", validate({ body: practiceSchema }), async (req, res) => {
    await loadProfile(req.user.id);
    // $push with $slice keeps only the newest MAX_PRACTICE_ENTRIES entries.
    const profile = await PlacementProfile.findOneAndUpdate(
        { studentId: req.user.id },
        { $push: { practice: { $each: [{ ...req.body, date: req.body.date ?? new Date() }], $sort: { date: 1 }, $slice: -MAX_PRACTICE_ENTRIES } } },
        { returnDocument: "after", runValidators: true }
    );
    res.status(201).json(present(profile));
});

router.delete("/practice/:id", async (req, res) => {
    const profile = await loadProfile(req.user.id);
    const entry = profile.practice.id(req.params.id);
    if (!entry) throw notFound("Practice entry not found.");
    entry.deleteOne();
    await profile.save();
    res.json(present(profile));
});

export default router;
