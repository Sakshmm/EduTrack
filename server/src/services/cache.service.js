/**
 * Small cache with two back ends:
 *   - Redis, when REDIS_URL is set (shared by every server instance)
 *   - an in-memory Map with expiry otherwise (single instance, zero setup)
 * If Redis is configured but unreachable, the in-memory store is used and a
 * warning is logged, so the app never fails because the cache is down.
 *
 * CACHE_TTL_SECONDS (default 30; 0 disables caching, as in tests).
 */
import { createClient } from "redis";
import { logger } from "../utils/logger.js";

const DEFAULT_TTL = Number(process.env.CACHE_TTL_SECONDS ?? (process.env.NODE_ENV === "test" ? 0 : 30));

const memory = new Map();
let redis = null;
let backend = "memory";

export async function initCache() {
    if (!process.env.REDIS_URL) return backend;
    try {
        const client = createClient({ url: process.env.REDIS_URL, socket: { connectTimeout: 3000, reconnectStrategy: false } });
        client.on("error", error => logger.warn(`Redis error: ${error.message}`));
        await client.connect();
        redis = client;
        backend = "redis";
        logger.info("Cache: connected to Redis.");
    } catch (error) {
        logger.warn(`Cache: Redis unavailable (${error.message}); using in-memory cache.`);
    }
    return backend;
}

export async function closeCache() {
    if (redis) await redis.quit().catch(() => {});
}

export function cacheInfo() {
    return { backend, ttlSeconds: DEFAULT_TTL, enabled: DEFAULT_TTL > 0 };
}

async function get(key) {
    if (redis) {
        const raw = await redis.get(key).catch(() => null);
        return raw ? JSON.parse(raw) : undefined;
    }
    const entry = memory.get(key);
    if (!entry) return undefined;
    if (entry.expires < Date.now()) {
        memory.delete(key);
        return undefined;
    }
    return entry.value;
}

async function set(key, value, ttl) {
    if (redis) return redis.set(key, JSON.stringify(value), { expiration: { type: "EX", value: ttl } }).catch(() => {});
    memory.set(key, { value, expires: Date.now() + ttl * 1000 });
}

/** Return the cached value for `key`, or compute, store and return it. */
export async function remember(key, compute, ttl = DEFAULT_TTL) {
    if (ttl <= 0) return compute();
    const cached = await get(key);
    if (cached !== undefined) return cached;
    const value = await compute();
    await set(key, value, ttl);
    return value;
}
