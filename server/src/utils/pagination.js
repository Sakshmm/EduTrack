import { z } from "zod";

/** Query-string fields shared by every paginated list endpoint. */
export const paginationQuery = {
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).optional()
};

/** page/limit → skip/limit for Mongo. */
export function toSkipLimit({ page = 1, limit = 20 }) {
    return { skip: (page - 1) * limit, limit };
}

export function pageMeta({ page = 1, limit = 20 }, total) {
    return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

/** Escape user input for use inside a RegExp (search boxes). */
export function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
