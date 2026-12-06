/**
 * File storage with interchangeable drivers (STORAGE_DRIVER):
 *
 *   local (default)  files stay in UPLOAD_DIR on the server's disk
 *   s3               files go to an S3-compatible object store
 *                    (AWS S3, Cloudflare R2, MinIO, …)
 *
 * Uploads always land in UPLOAD_DIR first (Multer writes there), so the
 * content can be verified and text-extracted locally. `persist()` then
 * moves the file to its final home and returns the storage key that is
 * saved in the database. Downloads go through `open()`, which returns a
 * readable stream, so the API never cares where a file lives.
 *
 * Older records store an absolute path; the local driver still resolves
 * them by falling back to their base name inside UPLOAD_DIR.
 */
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../config/env.js";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export const UPLOAD_DIR = path.resolve(serverRoot, env.UPLOAD_DIR || "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/** Delete a local file, ignoring "already gone". */
export async function removeFile(absolutePath) {
    if (!absolutePath) return;
    await fsp.rm(absolutePath, { force: true });
}

/* ---------------- local driver ---------------- */

async function resolveLocal(key) {
    if (!key) return null;
    const candidates = [path.join(UPLOAD_DIR, path.basename(key))];
    if (path.isAbsolute(key)) candidates.unshift(key);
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

const localDriver = {
    name: "local",
    async persist(localPath) {
        return path.basename(localPath); // already in UPLOAD_DIR
    },
    async open(key) {
        const absolute = await resolveLocal(key);
        if (!absolute) return null;
        const { size } = await fsp.stat(absolute);
        return { stream: fs.createReadStream(absolute), size };
    },
    async remove(key) {
        const absolute = await resolveLocal(key);
        if (absolute) await removeFile(absolute);
    }
};

/* ---------------- S3-compatible driver ---------------- */

let s3Client;

async function s3() {
    if (!s3Client) {
        // Loaded only when the s3 driver is selected.
        const { S3Client } = await import("@aws-sdk/client-s3");
        s3Client = new S3Client({
            region: env.S3_REGION,
            ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
            credentials: env.S3_ACCESS_KEY_ID
                ? { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY }
                : undefined,
            requestChecksumCalculation: "WHEN_REQUIRED",
            responseChecksumValidation: "WHEN_REQUIRED"
        });
    }
    return s3Client;
}

const s3Driver = {
    name: "s3",
    async persist(localPath) {
        const { PutObjectCommand } = await import("@aws-sdk/client-s3");
        const key = `submissions/${path.basename(localPath)}`;
        const { size } = await fsp.stat(localPath);
        await (await s3()).send(new PutObjectCommand({
            Bucket: env.S3_BUCKET,
            Key: key,
            Body: fs.createReadStream(localPath),
            ContentLength: size
        }));
        await removeFile(localPath); // the local copy was only a staging area
        return key;
    },
    async open(key) {
        // Records created before switching drivers still live on disk.
        if (!key.startsWith("submissions/")) return localDriver.open(key);
        const { GetObjectCommand } = await import("@aws-sdk/client-s3");
        try {
            const object = await (await s3()).send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
            return { stream: object.Body, size: object.ContentLength };
        } catch (error) {
            if (error.name === "NoSuchKey" || error.$metadata?.httpStatusCode === 404) return null;
            throw error;
        }
    },
    async remove(key) {
        if (!key.startsWith("submissions/")) return localDriver.remove(key);
        const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
        await (await s3()).send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
    }
};

export const storage = env.STORAGE_DRIVER === "s3" ? s3Driver : localDriver;
