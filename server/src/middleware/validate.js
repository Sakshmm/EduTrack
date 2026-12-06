/**
 * Request validation with Zod.
 *
 *   router.post("/", validate({ body: createSchema }), controller)
 *
 * The parsed (coerced, trimmed, defaulted) values replace req.body and
 * req.params. Express 5 makes req.query read-only, so the parsed query is
 * exposed as req.validatedQuery.
 */
import mongoose from "mongoose";
import { z } from "zod";
import { badRequest } from "../utils/AppError.js";

function formatIssues(issues) {
    return issues.map(issue => ({
        field: issue.path.join("."),
        message: issue.message
    }));
}

export function validate({ body, params, query } = {}) {
    return (req, res, next) => {
        const parts = [["body", body], ["params", params], ["query", query]];

        for (const [part, schema] of parts) {
            if (!schema) continue;

            const result = schema.safeParse(req[part] ?? {});
            if (!result.success) {
                const errors = formatIssues(result.error.issues);
                return next(badRequest(errors[0]?.message || "Invalid request.", errors));
            }

            if (part === "query") req.validatedQuery = result.data;
            else req[part] = result.data;
        }
        next();
    };
}

/** Zod schema for a MongoDB ObjectId string. */
export const objectId = z.string().refine(value => mongoose.isValidObjectId(value), "Invalid id.");

/**
 * router.param handler: every `:id` must be a valid ObjectId. Rejecting early
 * turns would-be CastErrors (500s) into clean 400s.
 */
export function objectIdParam(req, res, next, value) {
    if (!mongoose.isValidObjectId(value)) return next(badRequest("Invalid id."));
    next();
}
