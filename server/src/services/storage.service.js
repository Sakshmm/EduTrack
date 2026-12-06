/**
 * Local disk storage for uploaded files.
 *
 * Submissions store only the generated file name, never an absolute path,
 * so the uploads folder can move (another machine, a Docker volume) without
 * breaking downloads. Older records that stored an absolute path are still
 * resolved by falling back to their base name inside the uploads folder.
 */
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../config/env.js";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export const UPLOAD_DIR = path.resolve(serverRoot, env.UPLOAD_DIR || "uploads");

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/** Absolute path of a stored file, or null if it no longer exists. */
export async function resolveStoredFile(storedPath) {
    if (!storedPath) return null;

    const candidates = [path.join(UPLOAD_DIR, path.basename(storedPath))];
    if (path.isAbsolute(storedPath)) candidates.unshift(storedPath);

    for (const candidate of candidates) {
        try {
            await fsp.access(candidate, fs.constants.R_OK);
            return candidate;
        } catch {
            // try the next candidate
        }
    }
    return null;
}

/** Delete an uploaded file, ignoring "already gone". */
export async function removeFile(absolutePath) {
    if (!absolutePath) return;
    await fsp.rm(absolutePath, { force: true });
}
