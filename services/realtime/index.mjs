/**
 * EduTrack realtime microservice: raw node:http, no framework, no dependencies.
 *
 *   GET  /health    liveness + connected client count (used by the gateway)
 *   GET  /stream    Server-Sent Events for the signed-in user (JWT cookie)
 *   POST /publish   internal: { userIds, event, data } → push to those users
 *                   (requires the x-internal-key header)
 *
 * The API calls /publish whenever it creates notifications; browsers keep
 * one /stream connection open and refresh their bell instantly instead of
 * waiting for the next poll.
 *
 * Env: REALTIME_PORT (4000), JWT_SECRET, INTERNAL_API_KEY
 */
import http from "node:http";
import { EventEmitter } from "node:events";
import crypto from "node:crypto";
import { readCookie, verifyJwt } from "../shared/jwt.mjs";

const PORT = Number(process.env.REALTIME_PORT || 4000);
const { JWT_SECRET, INTERNAL_API_KEY } = process.env;
const HEARTBEAT_MS = 25_000;
const MAX_BODY_BYTES = 64 * 1024;

if (!JWT_SECRET || !INTERNAL_API_KEY) {
    console.error("[realtime] JWT_SECRET and INTERNAL_API_KEY are required.");
    process.exit(1);
}

// One emitter channel per user id; each open stream is a listener.
const bus = new EventEmitter();
bus.setMaxListeners(0);
let connections = 0;

function json(res, status, body) {
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

function safeEqual(a, b) {
    const left = Buffer.from(String(a ?? ""));
    const right = Buffer.from(String(b));
    return left.length === right.length && crypto.timingSafeEqual(left, right);
}

async function readJson(req) {
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) throw new Error("Body too large");
        chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function stream(req, res) {
    const token = readCookie(req.headers.cookie, "token") || (req.headers.authorization ?? "").replace(/^Bearer /, "");
    const user = verifyJwt(token, JWT_SECRET);
    if (!user?.id) return json(res, 401, { success: false, message: "Please login first." });

    // res is a writable stream: SSE frames are written as events happen.
    res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no"
    });
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    send("hello", { userId: user.id });

    const channel = `user:${user.id}`;
    const listener = ({ event, data }) => send(event, data);
    bus.on(channel, listener);
    connections++;

    const heartbeat = setInterval(() => res.write(": keep-alive\n\n"), HEARTBEAT_MS);
    heartbeat.unref();

    req.on("close", () => {
        clearInterval(heartbeat);
        bus.off(channel, listener);
        connections--;
    });
}

async function publish(req, res) {
    if (!safeEqual(req.headers["x-internal-key"], INTERNAL_API_KEY)) {
        return json(res, 401, { success: false, message: "Internal key required." });
    }
    let body;
    try {
        body = await readJson(req);
    } catch {
        return json(res, 400, { success: false, message: "Invalid JSON body." });
    }
    if (!Array.isArray(body.userIds) || typeof body.event !== "string") {
        return json(res, 400, { success: false, message: "Expected { userIds: [], event, data }." });
    }

    let delivered = 0;
    for (const userId of body.userIds) {
        const channel = `user:${userId}`;
        delivered += bus.listenerCount(channel);
        bus.emit(channel, { event: body.event, data: body.data ?? {} });
    }
    json(res, 200, { success: true, delivered });
}

const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, "http://localhost");
    if (req.method === "GET" && pathname === "/health") return json(res, 200, { status: "ok", service: "realtime", connections });
    if (req.method === "GET" && pathname === "/stream") return stream(req, res);
    if (req.method === "POST" && pathname === "/publish") return publish(req, res).catch(() => json(res, 500, { success: false }));
    json(res, 404, { success: false, message: "Not found" });
});

server.listen(PORT, () => console.log(`[realtime] listening on http://localhost:${PORT}`));

for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => server.close(() => process.exit(0)));
}
