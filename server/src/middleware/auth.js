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
import { User } from "../models/User.js";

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

/**
 * Resolve the signed-in user from the database, not just the token.
 * The token proves identity; the CURRENT role and active flag come from
 * the database, so deactivating an account or changing a role takes effect
 * on the very next request instead of when the token expires.
 */
async function loadSessionUser(payload) {
    if (!payload) return null;
    const user = await User.findById(payload.id).select("role isActive").lean();
    // `=== false`: accounts created before the isActive field existed have
    // no value stored and must count as active (.lean() skips defaults).
    if (!user || user.isActive === false) return null;
    return { id: String(user._id), role: user.role };
}

export async function requireAuth(req, res, next) {
    const token = readToken(req);
    if (!token) return next(unauthorized("Please login first."));

    const payload = verifyRequest(req);
    if (!payload) return next(unauthorized("Invalid or expired session."));

    const user = await loadSessionUser(payload);
    if (!user) return next(unauthorized("This account is disabled or no longer exists."));

    req.user = user;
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
    return async (req, res, next) => {
        const user = await loadSessionUser(verifyRequest(req));
        if (!user || !roles.includes(user.role)) return res.redirect("/");
        req.user = user;
        next();
    };
}
