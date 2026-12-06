/**
 * Assignment file uploads (Multer + content verification).
 *
 * Two layers of checks:
 *  1. Multer rejects files by extension and size before they are written.
 *  2. verifyFileSignature reads the first bytes of the saved file (a Buffer)
 *     and checks them against the format's "magic number", so a renamed
 *     executable cannot pass as a PDF. Files that fail are deleted.
 */
import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import multer from "multer";
import { env } from "../config/env.js";
import { badRequest } from "../utils/AppError.js";
import { UPLOAD_DIR, removeFile } from "../services/storage.service.js";

const SIGNATURES = {
    ".pdf": buffer => buffer.subarray(0, 5).toString("latin1") === "%PDF-",
    // DOCX files are ZIP archives: they start with "PK\x03\x04".
    ".docx": buffer => buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])),
    // Plain text must not contain NUL bytes (a strong sign of binary content).
    ".txt": buffer => !buffer.includes(0x00)
};

export const ALLOWED_EXTENSIONS = Object.keys(SIGNATURES);

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${extension}`);
    }
});

export const assignmentUpload = multer({
    storage,
    limits: { fileSize: env.UPLOAD_MAX_MB * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        if (!ALLOWED_EXTENSIONS.includes(extension)) {
            return cb(badRequest("Only PDF, DOCX and TXT files are allowed."));
        }
        cb(null, true);
    }
});

async function readHead(filePath, length = 4096) {
    const handle = await fsp.open(filePath, "r");
    try {
        const buffer = Buffer.alloc(length);
        const { bytesRead } = await handle.read(buffer, 0, length, 0);
        return buffer.subarray(0, bytesRead);
    } finally {
        await handle.close();
    }
}

export async function verifyFileSignature(req, res, next) {
    if (!req.file) return next();

    const extension = path.extname(req.file.originalname).toLowerCase();
    const head = await readHead(req.file.path);

    if (!head.length || !SIGNATURES[extension]?.(head)) {
        await removeFile(req.file.path);
        return next(badRequest(`File content does not match the ${extension} format.`));
    }
    next();
}
