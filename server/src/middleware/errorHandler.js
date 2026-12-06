import mongoose from "mongoose";
import multer from "multer";
import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";
import { env } from "../config/env.js";

/** JSON 404 for unknown /api routes (mounted after all API routers). */
export function apiNotFound(req, res) {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
}

/** Translate known library errors into AppErrors with safe messages. */
function normalize(error) {
    if (error instanceof AppError) return error;

    if (error instanceof multer.MulterError) {
        return new AppError(400, error.code === "LIMIT_FILE_SIZE"
            ? `File size cannot exceed ${env.UPLOAD_MAX_MB} MB.`
            : error.message);
    }

    if (error instanceof mongoose.Error.CastError) {
        return new AppError(400, `Invalid ${error.path}.`);
    }

    if (error instanceof mongoose.Error.ValidationError) {
        const details = Object.values(error.errors).map(item => ({
            field: item.path,
            message: item.message
        }));
        return new AppError(400, details[0]?.message || "Validation failed.", details);
    }

    if (error?.code === 11000) {
        return new AppError(409, "A record with these details already exists.");
    }

    // Malformed JSON body (thrown by express.json()).
    if (error?.type === "entity.parse.failed") {
        return new AppError(400, "Request body is not valid JSON.");
    }

    if (error?.type === "entity.too.large") {
        return new AppError(413, "Request body is too large.");
    }

    return null;
}

// Express recognises error handlers by their four parameters, so `next`
// must stay in the signature even though it is unused.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
    const known = normalize(error);

    if (known && known.status < 500) {
        return res.status(known.status).json({
            success: false,
            message: known.message,
            ...(known.details ? { errors: known.details } : {})
        });
    }

    // Unexpected: log everything, reveal nothing.
    logger.error(error?.message || "Unhandled error", {
        requestId: req.id,
        method: req.method,
        url: req.originalUrl,
        stack: error?.stack
    });

    res.status(500).json({
        success: false,
        message: "Something went wrong.",
        requestId: req.id
    });
}
