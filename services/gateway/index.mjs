/**
 * EduTrack API gateway: raw node:http, no framework, no dependencies.
 *
 * One public entry point in front of the services:
 *   /realtime/*        → realtime service (prefix stripped)
 *   everything else    → api service (JSON API + legacy pages)
 *   GET /gateway/health → registry status
 *
 * Service discovery: SERVICES lists every instance of every service, e.g.
 *   SERVICES="api=http://127.0.0.1:3000,http://127.0.0.1:3001;realtime=http://127.0.0.1:4000"
 * A health checker probes each instance every HEALTH_INTERVAL_MS and only
 * healthy instances receive traffic (round-robin). An instance that fails a
 * proxied request is marked unhealthy immediately.
 *
 * Also: X-Request-Id propagation, X-Forwarded-* headers, per-IP rate limiting
 * (fixed window), and streaming in both directions (uploads, downloads and
 * Server-Sent Events pass straight through).
 *
 * Env: GATEWAY_PORT (8000), SERVICES, HEALTH_INTERVAL_MS (5000),
 *      RATE_LIMIT (300 requests) per RATE_WINDOW_MS (60000)
 */
import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.GATEWAY_PORT || 8000);
const HEALTH_INTERVAL_MS = Number(process.env.HEALTH_INTERVAL_MS || 5000);
const RATE_LIMIT = Number(process.env.RATE_LIMIT || 300);
const RATE_WINDOW_MS = Number(process.env.RATE_WINDOW_MS || 60_000);
const HEALTH_PATHS = { api: "/api/health", realtime: "/health" };

/* ---------------- service registry ---------------- */

function parseServices(spec) {
    const registry = {};
    for (const entry of String(spec ?? "").split(";").map(item => item.trim()).filter(Boolean)) {
        const [name, urls] = entry.split("=");
        registry[name.trim()] = urls.split(",").map(url => ({ url: url.trim().replace(/\/$/, ""), healthy: false, checkedAt: null, failures: 0 }));
    }
    return registry;
}

const registry = parseServices(process.env.SERVICES || "api=http://127.0.0.1:3000;realtime=http://127.0.0.1:4000");
const cursors = {};

async function checkInstance(service, instance) {
    try {
        const res = await fetch(instance.url + (HEALTH_PATHS[service] ?? "/health"), { signal: AbortSignal.timeout(2000) });
        instance.healthy = res.ok;
    } catch {
        instance.healthy = false;
    }
    instance.failures = instance.healthy ? 0 : instance.failures + 1;
    instance.checkedAt = new Date().toISOString();
}

async function checkAll() {
    await Promise.all(Object.entries(registry).flatMap(([service, instances]) => instances.map(instance => checkInstance(service, instance))));
}

/** Next healthy instance of a service (round-robin), or null. */
function pick(service) {
    const healthy = (registry[service] ?? []).filter(instance => instance.healthy);
    if (!healthy.length) return null;
    cursors[service] = ((cursors[service] ?? -1) + 1) % healthy.length;
    return healthy[cursors[service]];
}

/* ---------------- rate limiting (fixed window per IP) ---------------- */

const windows = new Map();

function rateLimited(ip) {
    const now = Date.now();
    const current = windows.get(ip);
    if (!current || current.resetAt <= now) {
        windows.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
        return false;
    }
    current.count++;
    return current.count > RATE_LIMIT;
}

setInterval(() => {
    const now = Date.now();
    for (const [ip, window] of windows) if (window.resetAt <= now) windows.delete(ip);
}, RATE_WINDOW_MS).unref();

/* ---------------- proxy ---------------- */

function send(res, status, body, headers = {}) {
    res.writeHead(status, { "Content-Type": "application/json", ...headers }).end(JSON.stringify(body));
}

function route(pathname) {
    if (pathname === "/realtime" || pathname.startsWith("/realtime/")) {
        return { service: "realtime", path: pathname.slice("/realtime".length) || "/" };
    }
    return { service: "api", path: pathname };
}

function proxy(req, res) {
    const requestId = /^[\w-]{1,64}$/.test(req.headers["x-request-id"] ?? "") ? req.headers["x-request-id"] : crypto.randomUUID();
    const url = new URL(req.url, "http://gateway");

    if (url.pathname === "/gateway/health") {
        return send(res, 200, { status: "ok", services: registry }, { "X-Request-Id": requestId });
    }

    const ip = req.socket.remoteAddress ?? "unknown";
    if (rateLimited(ip)) {
        return send(res, 429, { success: false, message: "Too many requests. Please slow down." }, { "Retry-After": Math.ceil(RATE_WINDOW_MS / 1000), "X-Request-Id": requestId });
    }

    const { service, path } = route(url.pathname);

    // Internal service-to-service endpoints are never exposed publicly.
    if (service === "realtime" && path.startsWith("/publish")) {
        return send(res, 404, { success: false, message: "Not found" }, { "X-Request-Id": requestId });
    }

    const instance = pick(service);
    if (!instance) {
        return send(res, 503, { success: false, message: `Service "${service}" is unavailable.` }, { "X-Request-Id": requestId });
    }

    const target = new URL(path + url.search, instance.url);
    const upstream = http.request(target, {
        method: req.method,
        headers: {
            ...req.headers,
            host: target.host,
            "x-request-id": requestId,
            "x-forwarded-for": [req.headers["x-forwarded-for"], ip].filter(Boolean).join(", "),
            "x-forwarded-proto": "http",
            "x-forwarded-host": req.headers.host ?? ""
        }
    }, upstreamRes => {
        res.writeHead(upstreamRes.statusCode, { ...upstreamRes.headers, "x-request-id": requestId, "x-served-by": `${service}@${instance.url}` });
        upstreamRes.pipe(res); // stream the response (files, SSE) without buffering
    });

    upstream.on("error", error => {
        if (clientGone) return; // the client disconnected first (e.g. closed an SSE stream)
        console.error(`[gateway] ${requestId} ${req.method} ${url.pathname} → ${instance.url} failed: ${error.message}`);
        instance.healthy = false; // fail fast; the health checker will restore it
        if (!res.headersSent) send(res, 502, { success: false, message: `Service "${service}" did not respond.` }, { "X-Request-Id": requestId });
        else res.end();
    });

    // The client went away before the response finished (e.g. closed an SSE
    // stream): stop the upstream request too. Note: req "close" is NOT the
    // right signal here; it fires as soon as the request body has been read.
    let clientGone = false;
    res.on("close", () => {
        if (!res.writableFinished) {
            clientGone = true;
            upstream.destroy();
        }
    });
    req.pipe(upstream); // stream the request body (uploads)
}

await checkAll();
setInterval(checkAll, HEALTH_INTERVAL_MS).unref();

const server = http.createServer(proxy);
server.listen(PORT, () => {
    const summary = Object.entries(registry).map(([name, list]) => `${name}: ${list.filter(item => item.healthy).length}/${list.length} healthy`).join(", ");
    console.log(`[gateway] listening on http://localhost:${PORT} (${summary})`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => server.close(() => process.exit(0)));
}
