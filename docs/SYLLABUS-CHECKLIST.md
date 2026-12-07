# Master checklist 1: Syllabus coverage (Units 1–8)

Every topic from the course syllabus, mapped to where it is implemented and how that was checked.

**Status key**
- ✅ **Verified**: implemented and checked by an automated test (or, where noted, by running it live).
- 🟡 **Implemented, not verified**: the code or configuration exists, but has not been run in its real environment.
- ⚪ **Practice**: a working habit or tool, demonstrated by how the project is built rather than by a feature.
- ❌ **Not done**.

Test suites referred to below: **API** = `server/tests` (192 tests) · **Smoke** = `server/scripts/smoke-test.mjs` (66 checks) · **Postman** = `npm run verify:postman` (92 requests) · **Client** = Vitest (55 tests) · **E2E** = Playwright in Chromium (8 journeys). Last full run: all passing.

## Unit 1: Web fundamentals

| Topic | Status | Implementation | Testing method |
|---|---|---|---|
| HTML | ✅ | `legacy/*.html`, `client/index.html`, semantic JSX (landmarks, headings, labelled forms) | E2E (role/label-based selectors only work on correct semantics) |
| CSS | ✅ | `legacy/style.css`, Tailwind design tokens in `client/src/styles/index.css` | E2E screenshots reviewed (`docs/screenshots`) |
| Web basics | ✅ | HTTP methods, status codes, cookies, CORS, CSP across the API | API, Smoke |
| Dev tools | ⚪ | Request ids in responses and logs; source maps in the Vite build | n/a |
| Git / GitHub setup | 🟡 | Git: commit history and checkpoint tags. GitHub: remote configured, nothing pushed | `git log`. A push to GitHub is still needed |
| JavaScript fundamentals | ✅ | Throughout | All suites |
| DOM | ✅ | `legacy/app.js` (task list), `legacy/student.html`, `legacy/teacher.html` | Smoke serves the pages; DOM logic not unit-tested |
| Events | ✅ | `legacy/app.js` listeners; React event handlers | Client, E2E |
| ES6 basics | ✅ | Modules, classes, destructuring, spread, optional chaining | All suites |
| Async JavaScript, Promises, async/await | ✅ | `legacy/api.js` (both `.then` and `await`), `Promise.all` / `allSettled` in the API and client | API, Client |
| Fetch API | ✅ | `legacy/api.js`, `legacy/login.html`; `fetch` in the gateway health checks | Smoke, API (microservices) |
| NPM, Node basics, modules, package.json | ✅ | Root, `server/` and `client/` packages with scripts | CI commands run locally |

## Unit 2: Node.js fundamentals and core modules

| Topic | Status | Implementation | Testing method |
|---|---|---|---|
| Node.js setup | ✅ | Node ≥ 20 (`engines`); `.env.example` | Every suite starts the server |
| REPL | ✅ | `npm run repl --prefix server` (`server/scripts/repl.mjs`): DB connected, models loaded | API `tests/repl.test.js` types real queries into the REPL |
| Global objects | ✅ | `process`, `os`, `performance`, `globalThis` in `services/runtime.service.js`; admin **System health** page | API `tests/runtime.test.js`, E2E |
| Event loop | ✅ | Live event-loop delay (`perf_hooks`); `GET /api/admin/system/event-loop-demo` runs an ordering experiment | API (asserts the observed order), E2E |
| CommonJS vs ES Modules, require vs import | ✅ | ESM everywhere; `createRequire` loads CommonJS `pdf-parse` (`services/fileText.service.js`) | API (PDF text extraction path) |
| File system | ✅ | `fs/promises`, file handles (`middleware/upload.js`), storage drivers | API, Smoke |
| Path | ✅ | `path` in storage, uploads, scripts | API |
| Streams | ✅ | CSV export (cursor → `Readable.from` → `pipeline`); streamed downloads; SSE; gateway pipes request and response; S3 streaming upload | API (CSV, S3, SSE through the gateway) |
| Buffers | ✅ | Upload magic-byte check; aws-chunked decoding in the S3 test server | API |
| HTTP module, creating a server | ✅ | `services/realtime` and `services/gateway`: raw `node:http`, no framework | API `tests/microservices.test.js` |
| Request / response | ✅ | All controllers; raw req/res in the services | API, Smoke |
| Events, EventEmitter | ✅ | `server/src/events/eventBus.js` (domain events, `captureRejections`); realtime fan-out | API (notifications, SSE) |
| Error handling | ✅ | `AppError`, central handler, `unhandledRejection` / `uncaughtException`, graceful shutdown | API |
| NPM packages, package.json, scripts, dependencies | ✅ | Dev vs prod dependencies; scripts for dev, test, lint, docs, perf, seed, debug | CI commands |

## Unit 3: Frontend development, project and debugging

| Topic | Status | Implementation | Testing method |
|---|---|---|---|
| Advanced JavaScript, async/await, Fetch, JSON | ✅ | `client/src/lib`, hooks | Client |
| Bootstrap / Tailwind basics | ✅ | Tailwind v4 | E2E screenshots |
| Component styling, reusable UI | ✅ | `client/src/components/ui/*` (28 exported components, charts included) | Client |
| Frontend testing | ✅ | Vitest + Testing Library (55); Playwright (8 browser journeys) | Client, E2E |
| Debugging, polishing UI/UX | ✅ | Screenshot review fixed 4 visible bugs (initials, calendar, stale link, ambiguous label) | E2E screenshots |
| Debugging Node apps | ✅ | `npm run debug` (`--inspect`), `.vscode/launch.json` (API, tests, attach), request ids, `LOG_LEVEL=debug` | Inspector start verified; VS Code sessions not automated |
| ESLint | ✅ | Server and services: ESLint flat config (`server/eslint.config.js`). Client: oxlint (ESLint-compatible rules) | `npm run lint`: clean |
| Logging | ✅ | Winston + Morgan with request ids (`server/src/utils/logger.js`) | API (request-id propagation) |

## Unit 4: Express.js and REST APIs

| Topic | Status | Implementation | Testing method |
|---|---|---|---|
| Express setup, middleware, routing | ✅ | `server/src/app.js`, `server/src/modules/*/…routes.js` | API |
| Route params, query params | ✅ | `:id` validation, filters, pagination | API |
| Request/response, body parsing | ✅ | JSON, urlencoded, multipart | API |
| REST API design, CRUD endpoints, status codes | ✅ | 86 endpoints, `/api/v1` alias, `docs/API.md` | API `docs.test.js` (all 86 exist), Postman |
| Error handling middleware, custom middleware | ✅ | `middleware/errorHandler.js`, `auth.js`, `validate.js`, `upload.js`, `requestLogger.js` | API |
| Validation, sanitization, validation libraries | ✅ | Zod schemas; ObjectId checks; regex escaping; CSV formula neutralising; http(s)-only links | API |
| Authentication, JWT, password hashing | ✅ | httpOnly JWT cookie (Bearer also accepted); bcrypt in a model hook | API, Smoke, E2E |
| Auth middleware, protected routes, role-based access | ✅ | `requireAuth` re-reads role/active from the DB; `services/access.service.js` | API (role matrix), E2E (student → /admin blocked) |
| File upload, Multer | ✅ | Uploads, resubmission, versioned downloads | API, Smoke, E2E |
| Cloud storage introduction | ✅ / 🟡 | `services/storage.service.js`: local and S3-compatible drivers | ✅ S3 driver tested with the real AWS SDK against a local S3-protocol server · 🟡 not tested against real AWS/R2 |
| Testing APIs with Postman | ✅ | `docs/postman/` collection + environment | Postman replay 92/92 |

## Unit 5: MongoDB and Mongoose

| Topic | Status | Implementation | Testing method |
|---|---|---|---|
| MongoDB setup | ✅ | In-memory MongoDB for dev and tests; local or Atlas via `MONGODB_URI` | All suites |
| MongoDB Atlas | 🟡 | Supported through `MONGODB_URI` | Not exercised: Atlas rejected this machine's IP |
| CRUD, Mongoose setup, schemas, models | ✅ | 13 models in `server/src/models` | API |
| Validation | ✅ | Schema validators; `tests/seed.test.js` validates every seeded document | API |
| Find, populate | ✅ | Throughout | API |
| Aggregation | ✅ | Teacher analytics, attendance, learning analytics, support, admin overview | API |
| Indexing, compound indexes | ✅ | Unique, compound, multikey, partial and TTL indexes | API `performance.test.js` |
| Performance | ✅ | `npm run perf` → `docs/PERFORMANCE.md` (`explain` with vs without indexes, e.g. 20 vs 48,061 docs examined) | API asserts every hot query uses IXSCAN with no in-memory SORT |
| Mongoose middleware, virtuals, static methods | ✅ | `pre('save')` hashing; `isOverdue`, `percentage`, `progress` virtuals; `Course.isTaughtBy`, `isLocked()`, `isMember()` | API |
| Relationships, referencing vs embedding | ✅ | Each choice reasoned in `docs/DATABASE.md` | API |
| Error handling, custom errors | ✅ | Cast, validation and duplicate-key errors mapped to 400/409 | API |

## Unit 6: React

| Topic | Status | Implementation | Testing method |
|---|---|---|---|
| Setup, JSX, components, props, state, functional components | ✅ | `client/src` | Client, E2E |
| useState, useEffect, event handling, forms, controlled components | ✅ | All pages | Client, E2E |
| Conditional rendering, lists, keys | ✅ | All pages | Client |
| useContext, useReducer | ✅ | `AuthProvider` (reducer), `NotificationsProvider`, `usePomodoro` (reducer state machine) | Client (`auth-context.test.js`, `usePomodoro.test.js`) |
| Custom hooks | ✅ | `useFetch`, `useAsyncAction`, `useDebouncedValue`, `usePomodoro`, `useAuth`, `useNotifications` | Client |
| React Router, route params, nested routes | ✅ | `:assignmentId`, `:roomId`, `courses/:courseId/{students,attendance}` | Client, E2E |
| API integration with Axios / Fetch | ✅ | `client/src/lib/api.js` (upload progress) | Client, E2E |
| State management, prop drilling, Context API | ✅ | Context and outlet context instead of prop drilling | Client |
| Styling in React, Tailwind | ✅ | Design system | E2E screenshots |

## Unit 7: Full-stack integration

| Topic | Status | Implementation | Testing method |
|---|---|---|---|
| Connecting React with Node/Express, CORS, proxy setup | ✅ | Vite proxy (`/api`, `/realtime`); CORS limited to `CLIENT_ORIGIN` | E2E |
| Environment variables | ✅ | Zod-validated server env; `VITE_API_TARGET`, `VITE_GATEWAY_TARGET` | API (env loading), E2E |
| Authentication flow, JWT storage, auth context, protected routes, login/logout | ✅ | httpOnly cookie, session restore, `ProtectedRoute` | Client, E2E |
| Role-based UI | ✅ | Separate navigation per role | E2E |
| CRUD full stack | ✅ | Users, departments, courses, assignments, attendance, study rooms, skills | E2E, Client |
| Loading states, error states | ✅ | Every page | Client |
| File upload full stack, progress bars | ✅ | `onUploadProgress` | Client, E2E |
| Search, filters, pagination (frontend) | ✅ | Users, courses, assignments, notifications, audit log | Client |
| Form validation, error messages | ✅ | Client checks + server field errors mapped to inputs | Client, E2E |
| UX basics, polishing | ✅ | Responsive layout, mobile drawer, empty states | E2E (mobile journey), screenshots |
| Integration testing | ✅ | Supertest (in-process), real-process smoke, browser E2E | API, Smoke, E2E |
| Bug fixing | ✅ | Bugs found by tests and screenshots are listed in commit messages | git history |

## Unit 8: Advanced backend and DevOps

| Topic | Status | Implementation | Testing method |
|---|---|---|---|
| Microservices basics | ✅ | `services/realtime`: separate process, own API, internal key | API `microservices.test.js` (7 tests); live run through the browser proxy |
| API gateway | ✅ | `services/gateway`: routing, request ids, rate limit, streaming proxy, internal routes blocked | API `microservices.test.js` |
| Service discovery | ✅ | Gateway registry (`SERVICES`) with health checks; only healthy instances get traffic; failover to 503 | API `microservices.test.js` |
| Logging, Winston/Morgan, structured logging | ✅ | JSON logs in production; request-id propagation across gateway → API | API |
| Caching, cache strategies | ✅ | Read-through TTL cache (`services/cache.service.js`) on the admin overview | API (memory backend) |
| Redis | 🟡 | Same cache with `REDIS_URL` (official `redis` client); in Compose | Not run: no Redis server available |
| Docker basics, Dockerfile, Docker Compose | 🟡 | `Dockerfile`, `client/Dockerfile`, `client/nginx.conf`, `docker-compose.yml` (web, gateway, api, realtime, mongo, redis) | Not built or run: Docker not installed. YAML syntax not machine-validated |
| CI/CD basics, GitHub Actions | 🟡 | `.github/workflows/ci.yml` (lint, API, smoke, Postman, client, build, E2E) | Every command passes locally; the workflow has not run on GitHub |
| Deploy workflow, deployment | 🟡 | `render.yaml`, `docs/DEPLOYMENT.md` | Not deployed |
| Cloud platforms | 🟡 | Render + Atlas plan; S3-compatible storage | Not exercised on a real account |
| Environment configurations | ✅ | `.env.example`, startup validation, per-environment behaviour (`NODE_ENV`, `TRUST_PROXY`) | API |

## Summary

- **Units 1–7:** every topic implemented. All are verified except Git push and Atlas, and except Dev tools, which is a practice rather than a feature.
- **Unit 8:** microservices, API gateway, service discovery, logging and caching are implemented and tested. **Redis, Docker/Compose, GitHub Actions and deployment are implemented but unverified.** They need Docker installed, a GitHub push and a cloud account; follow `docs/DEPLOYMENT.md`.
