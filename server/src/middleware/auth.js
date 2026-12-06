/**
 * Authentication and role-based authorization.
 *
 * The JWT normally travels in an httpOnly cookie (set by POST /api/login), so
 * browser JavaScript can never read it. API clients such as Postman may send
 * the same token as `Authorization: Bearer <token>` instead.
 */
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { unauthorized, forbidden } from "../utils/AppError.js";

export const AUTH_COOKIE = "token";

export function signToken(user) {
    return jwt.sign({ id: String(user._id), role: user.role }, env.JWT_SECRET, {
        expiresIn: env.JWT_EXPIRES_IN
    });
}

export function cookieOptions() {
    return {
        httpOnly: true,
        secure: env.isProduction,
        sameSite: "lax",
        path: "/"
    };
}

function readToken(req) {
    const header = req.get("authorization") || "";
    if (header.startsWith("Bearer ")) return header.slice(7).trim();
    return req.cookies?.[AUTH_COOKIE];
}

/** Returns the verified token payload, or null. Never throws. */
export function verifyRequest(req) {
    const token = readToken(req);
    if (!token) return null;
    try {
        return jwt.verify(token, env.JWT_SECRET);
    } catch {
        return null;
    }
}

export function requireAuth(req, res, next) {
    const token = readToken(req);
    if (!token) return next(unauthorized("Please login first."));

    const payload = verifyRequest(req);
    if (!payload) return next(unauthorized("Invalid or expired session."));

    req.user = { id: payload.id, role: payload.role };
    next();
}

/** Allow the request only if the user has one of the given roles. */
export function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return next(forbidden("Access denied."));
        }
        next();
    };
}

/**
 * For server-rendered pages: redirect to the login page instead of
 * returning a JSON error.
 */
export function requirePageRole(...roles) {
    return (req, res, next) => {
        const payload = verifyRequest(req);
        if (!payload || !roles.includes(payload.role)) return res.redirect("/");
        req.user = { id: payload.id, role: payload.role };
        next();
    };
}
