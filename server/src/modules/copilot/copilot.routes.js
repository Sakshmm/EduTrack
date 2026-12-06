import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { Assignment } from "../../models/Assignment.js";
import { Course } from "../../models/Course.js";
import { Submission } from "../../models/Submission.js";
import { assignmentFilterFor, visibleCourseIds } from "../../services/access.service.js";
import { getProvider } from "./providers.js";

const router = Router();

const askSchema = z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("explain"), question: z.string().trim().min(2, "Ask a question.").max(500) }),
    z.object({ mode: z.literal("quiz"), topic: z.string().trim().min(2, "Choose a topic.").max(200) }),
    z.object({ mode: z.literal("summarize"), text: z.string().trim().min(40, "Paste at least a few sentences to summarise.").max(20000) }),
    z.object({ mode: z.literal("plan"), hours: z.coerce.number().gt(0, "Hours must be between 1 and 16.").max(16, "Hours must be between 1 and 16.").default(3) })
], { error: "Mode must be explain, quiz, summarize or plan." });

/** The student's real academic context: their courses and pending work. */
async function studentContext(user) {
    const courseIds = await visibleCourseIds(user);
    const [courses, assignments, submitted] = await Promise.all([
        Course.find({ _id: { $in: courseIds } }).select("code title").lean(),
        Assignment.find({ ...(await assignmentFilterFor(user)), dueDate: { $gte: new Date(Date.now() - 7 * 86_400_000) } })
            .sort({ dueDate: 1 }).lean(),
        Submission.distinct("assignmentId", { studentId: user.id })
    ]);
    const done = new Set(submitted.map(String));
    return {
        courses: courses.map(course => ({ code: course.code, title: course.title })),
        pending: assignments.filter(item => !done.has(String(item._id)))
    };
}

router.use(requireAuth, requireRole("student"));

router.get("/status", async (req, res) => {
    const provider = getProvider();
    const context = await studentContext(req.user);
    res.json({
        success: true,
        mode: provider.name,
        disclaimer: provider.label,
        context: { courses: context.courses, pendingAssignments: context.pending.length }
    });
});

router.post("/ask", validate({ body: askSchema }), async (req, res) => {
    const provider = getProvider();
    const context = await studentContext(req.user);
    const { mode } = req.body;

    const answer = {
        explain: () => provider.explain({ question: req.body.question, context }),
        quiz: () => provider.quiz({ topic: req.body.topic, context }),
        summarize: () => provider.summarize({ text: req.body.text }),
        plan: () => provider.plan({ hours: req.body.hours, pending: context.pending, context })
    }[mode]();

    res.json({ success: true, mode: provider.name, disclaimer: provider.label, kind: mode, answer: await answer });
});

export default router;
