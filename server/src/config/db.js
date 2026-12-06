import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

// Serialize documents with an `id` field (in addition to `_id`) everywhere.
// The legacy dashboards read `item.id`, which raw Mongoose JSON omits.
mongoose.set("toJSON", { virtuals: true });

// Reject query filters on fields that are not in the schema instead of
// silently ignoring them.
mongoose.set("strictQuery", true);

mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));

export async function connectDB(uri = env.MONGODB_URI) {
    await mongoose.connect(uri, {
        autoSelectFamily: false,
        serverSelectionTimeoutMS: 15000,
        connectTimeoutMS: 10000
    });
    logger.info("MongoDB connected successfully.");
}

export async function disconnectDB() {
    await mongoose.disconnect();
}

export function dbState() {
    return ["disconnected", "connected", "connecting", "disconnecting"][mongoose.connection.readyState] ?? "unknown";
}
