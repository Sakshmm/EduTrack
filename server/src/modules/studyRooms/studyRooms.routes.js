/**
 * Collaborative study rooms (students). Only members can see a room; every
 * other id returns 404. Join with an 8-character code shared by a member.
 */
import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate, objectId, objectIdParam } from "../../middleware/validate.js";
import { badRequest, conflict, forbidden, notFound } from "../../utils/AppError.js";
import { Enrollment } from "../../models/Enrollment.js";
import { User } from "../../models/User.js";
import { GroupMessage, LIMITS, StudyGroup } from "../../models/StudyGroup.js";
import { notify } from "../../services/notification.service.js";

const router = Router();

/* ---------------- validation ---------------- */

const httpUrl = z.string().trim().max(2000).refine(value => {
    if (!value) return true;
    try {
        return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
        return false;
    }
}, "Links must start with http:// or https://.");

const createSchema = z.object({
    name: z.string().trim().min(3, "Room name must be at least 3 characters.").max(80),
    description: z.string().trim().max(500).default(""),
    courseId: objectId.nullable().default(null)
});
const joinSchema = z.object({ code: z.string().trim().toUpperCase().length(8, "Join codes have 8 characters.") });
const messageSchema = z.object({ body: z.string().trim().min(1, "Write a message.").max(2000) });
const messagesQuery = z.object({ before: z.coerce.date().optional(), limit: z.coerce.number().int().min(1).max(100).default(50) });
const taskSchema = z.object({
    title: z.string().trim().min(1, "Enter a task.").max(200),
    assigneeId: objectId.nullable().default(null),
    dueDate: z.coerce.date().nullable().default(null)
});
const taskUpdateSchema = z.object({
    title: z.string().trim().min(1).max(200).optional(),
    done: z.boolean().optional(),
    assigneeId: objectId.nullable().optional()
}).refine(body => Object.values(body).some(value => value !== undefined), "Nothing to update.");
const resourceSchema = z.object({
    title: z.string().trim().min(1, "Give the resource a title.").max(200),
    url: httpUrl.default(""),
    note: z.string().trim().max(5000).default("")
}).refine(body => body.url || body.note, "Add a link or a note.");

/* ---------------- helpers ---------------- */

const newCode = () => crypto.randomBytes(6).toString("base64url").replace(/[-_]/g, "").toUpperCase().padEnd(8, "X").slice(0, 8);

async function loadRoom(id, userId) {
    const room = await StudyGroup.findById(id);
    if (!room || !room.isMember(userId)) throw notFound("Study room not found.");
    return room;
}

const isOwner = (room, userId) => String(room.ownerId) === String(userId);

async function present(room, userId) {
    const ids = [...new Set([
        ...room.members.map(member => String(member.userId)),
        ...room.tasks.map(task => String(task.assigneeId)).filter(id => id !== "null"),
        ...room.resources.map(resource => String(resource.addedBy))
    ])];
    const people = new Map((await User.find({ _id: { $in: ids } }).select("name").lean()).map(user => [String(user._id), user.name]));
    await room.populate("courseId", "code title");

    return {
        id: room._id,
        name: room.name,
        description: room.description,
        course: room.courseId ? { id: room.courseId._id, code: room.courseId.code, title: room.courseId.title } : null,
        joinCode: room.joinCode,
        isOwner: isOwner(room, userId),
        progress: room.progress,
        limits: LIMITS,
        members: room.members.map(member => ({ id: member.userId, name: people.get(String(member.userId)) ?? "Former member", role: member.role, joinedAt: member.joinedAt })),
        tasks: room.tasks.map(task => ({
            id: task._id, title: task.title, done: task.done, dueDate: task.dueDate, completedAt: task.completedAt,
            assigneeId: task.assigneeId, assigneeName: task.assigneeId ? people.get(String(task.assigneeId)) ?? null : null
        })),
        resources: room.resources.map(resource => ({
            id: resource._id, title: resource.title, url: resource.url, note: resource.note, createdAt: resource.createdAt,
            addedBy: resource.addedBy, addedByName: people.get(String(resource.addedBy)) ?? "Former member"
        })).reverse()
    };
}

/* ---------------- routes ---------------- */

router.param("id", objectIdParam);
router.param("taskId", objectIdParam);
router.param("resourceId", objectIdParam);
router.use(requireAuth, requireRole("student"));

router.get("/", async (req, res) => {
    const rooms = await StudyGroup.find({ "members.userId": req.user.id }).sort({ updatedAt: -1 }).populate("courseId", "code");
    res.json({
        success: true,
        rooms: rooms.map(room => ({
            id: room._id, name: room.name, description: room.description, course: room.courseId?.code ?? null,
            members: room.members.length, tasks: room.tasks.length, progress: room.progress, isOwner: isOwner(room, req.user.id),
            updatedAt: room.updatedAt
        }))
    });
});

router.post("/", validate({ body: createSchema }), async (req, res) => {
    const { courseId } = req.body;
    if (courseId && !(await Enrollment.exists({ courseId, studentId: req.user.id, status: "active" }))) {
        throw badRequest("You can only link a room to a course you are enrolled in.");
    }
    let room;
    for (let attempt = 0; attempt < 5 && !room; attempt++) {
        try {
            room = await StudyGroup.create({
                ...req.body, ownerId: req.user.id, joinCode: newCode(), members: [{ userId: req.user.id, role: "owner" }]
            });
        } catch (error) {
            if (error.code !== 11000) throw error; // join code collision: try another
        }
    }
    res.status(201).json({ success: true, message: "Study room created.", room: await present(room, req.user.id) });
});

router.post("/join", validate({ body: joinSchema }), async (req, res) => {
    const room = await StudyGroup.findOne({ joinCode: req.body.code });
    if (!room) throw notFound("No study room has that code.");
    if (room.isMember(req.user.id)) throw conflict("You are already in this room.");
    if (room.members.length >= LIMITS.members) throw conflict(`This room is full (${LIMITS.members} members).`);

    room.members.push({ userId: req.user.id, role: "member" });
    await room.save();

    const student = await User.findById(req.user.id).select("name").lean();
    await notify([room.ownerId], { type: "announcement", title: `${student.name} joined ${room.name}`, link: `/student/rooms/${room._id}` });
    res.json({ success: true, message: `You joined ${room.name}.`, room: await present(room, req.user.id) });
});

router.get("/:id", async (req, res) => {
    res.json({ success: true, room: await present(await loadRoom(req.params.id, req.user.id), req.user.id) });
});

/** Leave; ownership passes to the longest-standing member, and an empty room is deleted. */
router.post("/:id/leave", async (req, res) => {
    const room = await loadRoom(req.params.id, req.user.id);
    room.members = room.members.filter(member => String(member.userId) !== req.user.id);

    if (!room.members.length) {
        await Promise.all([room.deleteOne(), GroupMessage.deleteMany({ groupId: room._id })]);
        return res.json({ success: true, message: "You left. The room was empty, so it was deleted." });
    }
    if (isOwner(room, req.user.id)) {
        const next = [...room.members].sort((a, b) => a.joinedAt - b.joinedAt)[0];
        next.role = "owner";
        room.ownerId = next.userId;
    }
    await room.save();
    res.json({ success: true, message: `You left ${room.name}.` });
});

router.delete("/:id", async (req, res) => {
    const room = await loadRoom(req.params.id, req.user.id);
    if (!isOwner(room, req.user.id)) throw forbidden("Only the room owner can delete it.");
    await Promise.all([room.deleteOne(), GroupMessage.deleteMany({ groupId: room._id })]);
    res.json({ success: true, message: "Study room deleted." });
});

/* Discussion: newest first, cursor pagination with ?before=<createdAt>. */
router.get("/:id/messages", validate({ query: messagesQuery }), async (req, res) => {
    const room = await loadRoom(req.params.id, req.user.id);
    const { before, limit } = req.validatedQuery;
    const messages = await GroupMessage.find({ groupId: room._id, ...(before ? { createdAt: { $lt: before } } : {}) })
        .sort({ createdAt: -1 }).limit(limit).populate("authorId", "name").lean();
    res.json({
        success: true,
        messages: messages.map(message => ({
            id: message._id, body: message.body, createdAt: message.createdAt,
            author: { id: message.authorId?._id, name: message.authorId?.name ?? "Former member" },
            mine: String(message.authorId?._id) === req.user.id
        })),
        hasMore: messages.length === limit
    });
});

router.post("/:id/messages", validate({ body: messageSchema }), async (req, res) => {
    const room = await loadRoom(req.params.id, req.user.id);
    const message = await GroupMessage.create({ groupId: room._id, authorId: req.user.id, body: req.body.body });
    await StudyGroup.updateOne({ _id: room._id }, { $currentDate: { updatedAt: true } });
    res.status(201).json({ success: true, message: { id: message._id, body: message.body, createdAt: message.createdAt, mine: true } });
});

/* Tasks */
function assertAssignee(room, assigneeId) {
    if (assigneeId && !room.isMember(assigneeId)) throw badRequest("Tasks can only be assigned to room members.");
}

router.post("/:id/tasks", validate({ body: taskSchema }), async (req, res) => {
    const room = await loadRoom(req.params.id, req.user.id);
    if (room.tasks.length >= LIMITS.tasks) throw conflict(`A room can have at most ${LIMITS.tasks} tasks.`);
    assertAssignee(room, req.body.assigneeId);
    room.tasks.push({ ...req.body, createdBy: req.user.id });
    await room.save();
    res.status(201).json({ success: true, room: await present(room, req.user.id) });
});

router.patch("/:id/tasks/:taskId", validate({ body: taskUpdateSchema }), async (req, res) => {
    const room = await loadRoom(req.params.id, req.user.id);
    const task = room.tasks.id(req.params.taskId);
    if (!task) throw notFound("Task not found.");
    assertAssignee(room, req.body.assigneeId);
    if (req.body.title !== undefined) task.title = req.body.title;
    if (req.body.assigneeId !== undefined) task.assigneeId = req.body.assigneeId;
    if (req.body.done !== undefined) {
        task.done = req.body.done;
        task.completedAt = req.body.done ? new Date() : null;
    }
    await room.save();
    res.json({ success: true, room: await present(room, req.user.id) });
});

router.delete("/:id/tasks/:taskId", async (req, res) => {
    const room = await loadRoom(req.params.id, req.user.id);
    const task = room.tasks.id(req.params.taskId);
    if (!task) throw notFound("Task not found.");
    if (String(task.createdBy) !== req.user.id && !isOwner(room, req.user.id)) throw forbidden("Only the task's creator or the room owner can delete it.");
    task.deleteOne();
    await room.save();
    res.json({ success: true, room: await present(room, req.user.id) });
});

/* Resources (links and notes) */
router.post("/:id/resources", validate({ body: resourceSchema }), async (req, res) => {
    const room = await loadRoom(req.params.id, req.user.id);
    if (room.resources.length >= LIMITS.resources) throw conflict(`A room can have at most ${LIMITS.resources} resources.`);
    room.resources.push({ ...req.body, addedBy: req.user.id });
    await room.save();
    res.status(201).json({ success: true, room: await present(room, req.user.id) });
});

router.delete("/:id/resources/:resourceId", async (req, res) => {
    const room = await loadRoom(req.params.id, req.user.id);
    const resource = room.resources.id(req.params.resourceId);
    if (!resource) throw notFound("Resource not found.");
    if (String(resource.addedBy) !== req.user.id && !isOwner(room, req.user.id)) throw forbidden("Only whoever shared it or the room owner can remove it.");
    resource.deleteOne();
    await room.save();
    res.json({ success: true, room: await present(room, req.user.id) });
});

export default router;
