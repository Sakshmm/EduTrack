/**
 * Minimal S3-compatible object server (raw node:http) for testing the s3
 * storage driver with the real AWS SDK, without an AWS account.
 * Supports path-style PutObject / GetObject / DeleteObject. It does NOT
 * check signatures; it verifies protocol behaviour, not AWS itself.
 *
 * Import AFTER ./env.js and BEFORE anything that loads src/config/env.js.
 * The env vars are set synchronously (with a port picked up front):
 * with top-level await, sibling imports may evaluate before this module
 * finishes, so the configuration must not depend on the awaited listen().
 */
import http from "node:http";

export const objects = new Map();
export const requests = [];

/** Decode an "aws-chunked" body: <hex size>[;chunk-signature=…]\r\n<data>\r\n … 0\r\n */
function decodeAwsChunked(buffer) {
    const parts = [];
    let offset = 0;
    while (offset < buffer.length) {
        const lineEnd = buffer.indexOf("\r\n", offset);
        const size = parseInt(buffer.subarray(offset, lineEnd).toString().split(";")[0], 16);
        if (!size) break;
        parts.push(buffer.subarray(lineEnd + 2, lineEnd + 2 + size));
        offset = lineEnd + 2 + size + 2;
    }
    return Buffer.concat(parts);
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const key = decodeURIComponent(url.pathname.slice(1)); // "bucket/key"
    requests.push(`${req.method} ${key}`);

    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    let body = Buffer.concat(chunks);
    if (/aws-chunked/.test(req.headers["content-encoding"] ?? "") || req.headers["x-amz-decoded-content-length"]) {
        body = decodeAwsChunked(body);
    }

    if (req.method === "PUT") {
        objects.set(key, body);
        res.writeHead(200, { ETag: '"fake"' }).end();
    } else if (req.method === "GET" || req.method === "HEAD") {
        const object = objects.get(key);
        if (!object) {
            res.writeHead(404, { "Content-Type": "application/xml" })
                .end("<?xml version=\"1.0\"?><Error><Code>NoSuchKey</Code><Message>Not found</Message></Error>");
            return;
        }
        res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": object.length });
        res.end(req.method === "GET" ? object : undefined);
    } else if (req.method === "DELETE") {
        objects.delete(key);
        res.writeHead(204).end();
    } else {
        res.writeHead(405).end();
    }
});

const PORT = 20000 + (process.pid % 20000);

Object.assign(process.env, {
    STORAGE_DRIVER: "s3",
    S3_BUCKET: "edutrack-test",
    S3_ENDPOINT: `http://127.0.0.1:${PORT}`,
    S3_REGION: "us-east-1",
    S3_ACCESS_KEY_ID: "test",
    S3_SECRET_ACCESS_KEY: "test"
});

await new Promise((resolve, reject) => server.once("error", reject).listen(PORT, "127.0.0.1", resolve));

export function stopFakeS3() {
    return new Promise(resolve => server.close(resolve));
}
