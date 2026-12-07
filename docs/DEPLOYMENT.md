# Deployment guide

> **Status: not yet deployed.** The configurations below are written and reviewed but have not been run on a
> real cloud account or with Docker (Docker is not installed on the development machine). Treat the first
> deployment as the test, and follow the checks at the end.

## Option A: Render (free tier) + MongoDB Atlas

1. **Database:** create a free cluster in MongoDB Atlas. Under **Network Access**, allow `0.0.0.0/0` (Render has no fixed IP on the free tier) and create a database user. Copy the connection string.
2. **Push the repository** to GitHub.
3. In Render, choose **New → Blueprint** and select the repository. Render reads [`render.yaml`](../render.yaml) and creates:
   - `edutrack-api`: the Express API (`server/`), with health check `/api/health`.
   - `edutrack-web`: the React build (`client/dist`), which rewrites `/api/*` to the API so the login cookie stays first-party.
4. Fill in the variables Render asks for:
   - `MONGODB_URI`: the Atlas string from step 1.
   - `CLIENT_ORIGIN`: the URL of `edutrack-web`.
   - `JWT_SECRET` is generated automatically. It must be at least 32 characters; the server refuses to start otherwise.
5. If Render gives the API a different URL than `edutrack-api.onrender.com`, update the rewrite `destination` in `render.yaml`.
6. Create the first admin account from your machine, pointing at Atlas:
   `MONGODB_URI=<atlas string> npm run create-user --prefix server`. Optionally run `npm run seed --prefix server` for demo data.

**Uploads:** Render's disk is wiped on every deploy. For real use, set `STORAGE_DRIVER=s3` and the `S3_*` variables (AWS S3, Cloudflare R2, or another S3-compatible store). That driver is tested against a local S3-protocol server, but not yet against real AWS.

## Option B: Docker Compose (any VM)

```bash
JWT_SECRET=$(openssl rand -hex 32) INTERNAL_API_KEY=$(openssl rand -hex 16) docker compose up --build -d
docker compose exec api npm run seed      # optional demo data
# open http://<host>:8080
```

This starts `web` (NGINX + React) → `gateway` → `api` + `realtime`, plus `mongo` and `redis`. Put a TLS-terminating proxy (Caddy, NGINX, a cloud load balancer) in front of port 8080 for HTTPS. In production the cookie is `Secure`, so HTTPS is required.

## Checks after the first deployment

| Check | Expected |
|---|---|
| `GET /api/health` | `200`, `"database": "connected"` |
| Sign in as the admin, then open **System health** | runtime, DB ping and cache backend shown (`redis` under Compose) |
| Sign in as a student and upload a PDF | upload succeeds; teacher can download it |
| `GET /realtime/stream` (Compose only) | `401` without login; with login, an SSE `hello` event |
| The Postman collection (Postman or Newman) with `baseUrl` set to the deployed `/api` URL | all requests pass |

Record the results in `docs/SYLLABUS-CHECKLIST.md`, and only then mark deployment as verified.
