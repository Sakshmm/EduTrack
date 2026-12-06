/**
 * Verify an HS256 JSON Web Token with node:crypto only (no library),
 * so the microservices can authenticate users with the API's JWT_SECRET.
 * Returns the payload, or null if the token is malformed, forged or expired.
 */
import crypto from "node:crypto";

const decode = part => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

export function verifyJwt(token, secret, now = Date.now()) {
    const parts = String(token ?? "").split(".");
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;

    try {
        if (decode(header).alg !== "HS256") return null; // reject "none" and other algorithms
        const expected = crypto.createHmac("sha256", secret).update(`${header}.${payload}`).digest();
        const given = Buffer.from(signature, "base64url");
        if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;

        const claims = decode(payload);
        if (typeof claims.exp === "number" && claims.exp * 1000 <= now) return null;
        return claims;
    } catch {
        return null;
    }
}

/** Read one cookie from a Cookie header. */
export function readCookie(header, name) {
    for (const pair of String(header ?? "").split(";")) {
        const [key, ...rest] = pair.trim().split("=");
        if (key === name) return decodeURIComponent(rest.join("="));
    }
    return null;
}
