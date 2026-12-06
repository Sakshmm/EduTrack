/**
 * Request IDs + HTTP access logging (Morgan piped into Winston).
 *
 * Every request gets an id (reused from an incoming X-Request-Id header, e.g.
 * from an API gateway, or generated here). It is echoed back in the response
 * header and included in logs and 500 responses, so a user-reported error
 * can be traced to its log line.
 */
import { randomUUID } from "node:crypto";
import morgan from "morgan";
import { logger } from "../utils/logger.js";

export function requestId(req, res, next) {
    const incoming = req.get("x-request-id");
    req.id = incoming && /^[\w-]{1,64}$/.test(incoming) ? incoming : randomUUID();
    res.set("X-Request-Id", req.id);
    next();
}

morgan.token("id", req => req.id);
morgan.token("user", req => req.user?.id || "-");

export const httpLogger = morgan(
    ":id :method :url :status :res[content-length] - :response-time ms user=:user",
    {
        stream: { write: line => logger.http(line.trim()) },
        // Static assets would drown out the API traffic.
        skip: req => !req.originalUrl.startsWith("/api")
    }
);
