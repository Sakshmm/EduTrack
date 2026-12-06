/**
 * Environment configuration.
 *
 * Every environment variable the server uses is declared and validated here,
 * once, at startup. The rest of the code imports `env` instead of reading
 * process.env directly, so a missing or malformed value fails fast with a
 * clear message rather than surfacing later as a confusing runtime error.
 */
import "dotenv/config";
import { z } from "zod";

const schema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),

    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),

    JWT_SECRET: z.string().min(1, "JWT_SECRET is required"),
    JWT_EXPIRES_IN: z.string().default("7d"),

    // Origin of the React app, used for CORS and for allowing it to embed
    // the legacy dashboards in an iframe.
    CLIENT_ORIGIN: z.string().default("http://localhost:5173"),

    LOG_LEVEL: z.enum(["error", "warn", "info", "http", "debug"]).default("info"),

    // Where uploaded files are stored. Defaults to server/uploads.
    UPLOAD_DIR: z.string().optional(),

    // Which proxies to trust for X-Forwarded-For (Express "trust proxy"):
    // e.g. "loopback" behind the local gateway, "1" behind one load balancer.
    // Default: 1 in production, off otherwise.
    TRUST_PROXY: z.string().optional(),

    // Realtime microservice (optional): where to publish live events, and
    // the shared key that authorises the API to publish.
    REALTIME_URL: z.string().optional(),
    INTERNAL_API_KEY: z.string().min(16, "must be at least 16 characters").optional(),

    // File storage: "local" (UPLOAD_DIR) or "s3" (any S3-compatible store).
    STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
    S3_BUCKET: z.string().optional(),
    S3_REGION: z.string().default("us-east-1"),
    S3_ENDPOINT: z.string().optional(),          // e.g. MinIO / R2 endpoint; omit for AWS
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    UPLOAD_MAX_MB: z.coerce.number().positive().max(50).default(10),
    LOGIN_RATE_LIMIT: z.coerce.number().int().positive().default(20)
}).superRefine((value, ctx) => {
    if (value.STORAGE_DRIVER === "s3" && !value.S3_BUCKET) {
        ctx.addIssue({ code: "custom", path: ["S3_BUCKET"], message: "is required when STORAGE_DRIVER=s3" });
    }
    if (value.NODE_ENV === "production" && value.JWT_SECRET.length < 32) {
        ctx.addIssue({
            code: "custom",
            path: ["JWT_SECRET"],
            message: "must be at least 32 characters in production"
        });
    }
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
    const problems = parsed.error.issues
        .map(issue => `  - ${issue.path.join(".")}: ${issue.message}`)
        .join("\n");
    // The logger depends on env, so plain console output is used here.
    console.error(`Invalid environment configuration:\n${problems}\n` +
        "Copy server/.env.example to server/.env and fill in the values.");
    process.exit(1);
}

export const env = Object.freeze({
    ...parsed.data,
    isProduction: parsed.data.NODE_ENV === "production",
    isTest: parsed.data.NODE_ENV === "test"
});
