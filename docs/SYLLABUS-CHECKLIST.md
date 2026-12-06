# Syllabus completion checklist

An honest map of every syllabus topic to where it is implemented.

**✅ Implemented and tested** · **🟡 Partly implemented, or implemented but not tested** · **❌ Not implemented**

"Tested" means covered by the automated suites (`npm test`, `npm run verify:postman`) or verified by running it.

## Unit 1: Web fundamentals

| Topic | Status | Where |
|---|---|---|
| HTML, CSS, web basics | ✅ | `legacy/*.html`, React + Tailwind client |
| JavaScript fundamentals, ES6 | ✅ | Throughout (modules, destructuring, async/await, optional chaining) |
| DOM and events | ✅ | `legacy/app.js` (task list), `legacy/student.html`, `legacy/teacher.html` |
| Async JS, Fetch API, Promises, async/await | ✅ | `legacy/api.js` (both `.then` and `await` styles), the whole client |
| NPM, Node basics, modules, package.json | ✅ | `package.json` scripts in root, server and client |
| Git / GitHub | 🟡 | Git history with checkpoint tags and module commits; a GitHub Actions workflow exists but has not run, and nothing has been pushed |
| Dev tools | 🟡 | Request ids in responses and logs; not separately demonstrated |

## Unit 2: Node.js core

| Topic | Status | Where |
|---|---|---|
| Setup, global objects | ✅ | `process.env`, `process.on('SIGTERM')`, `process.uptime()`, `process.memoryUsage()` |
| REPL | 🟡 | `npm run repl --prefix server` (models preloaded). Works only with a reachable `MONGODB_URI`; no automated test. |
| Event loop | ✅ | `/api/health` reports event-loop delay (`perf_hooks.monitorEventLoopDelay`); unref'd timers in the reminder job; Copilot topic explains phases |
| CommonJS vs ES modules, require vs import | ✅ | ESM everywhere; `createRequire` loads CommonJS `pdf-parse` (`services/fileText.service.js`) |
| File system, path | ✅ | `fs/promises`, file handles (`middleware/upload.js`), `storage.service.js` |
| Streams | ✅ | Grade CSV export: Mongo cursor → `Readable.from` → `stream.pipeline` (`GET /api/assignments/:id/grades.csv`); `res.download` streams files |
| Buffers | ✅ | Upload magic-byte check (`middleware/upload.js`) |
| HTTP module, creating a server | 🟡 | Server created via Express (`app.listen`, graceful `server.close`); no raw `http.createServer` demo |
| Request/response | ✅ | All controllers |
| Events, EventEmitter | ✅ | `events/eventBus.js` (domain events, `captureRejections`) → notification listeners |
| Error handling | ✅ | `AppError`, central `errorHandler`, `unhandledRejection`/`uncaughtException` handlers |
| NPM packages, scripts, dependencies | ✅ | Workspace scripts; dev vs prod dependencies |

## Unit 3: Frontend development and debugging

| Topic | Status | Where |
|---|---|---|
| Advanced JS, async/await, Fetch, JSON | ✅ | Client data layer (`lib/api.js`, `hooks/useFetch.js`) |
| Tailwind CSS, component styling, reusable UI | ✅ | Design tokens `client/src/styles/index.css`, `components/ui/*` |
| Frontend testing | ✅ | Vitest + Testing Library, 42 tests |
| Debugging, UI/UX polish | 🟡 | Loading, empty and error states everywhere; not reviewed by a designer or tested in a real browser by the developer |
| Debugging Node apps | ✅ | Request ids, Winston levels, `npm run repl` |
| ESLint | 🟡 | `oxlint` (ESLint-compatible rules) on the client; no linter on the server |
| Logging | ✅ | Winston (JSON in production) + Morgan access logs |

## Unit 4: Express.js and REST APIs

| Topic | Status | Where |
|---|---|---|
| Express setup, routing, route params, query params | ✅ | `server/src/modules/*/…routes.js` |
| Request/response, body parsing | ✅ | `app.js` |
| REST API design, CRUD endpoints, status codes | ✅ | 65 documented endpoints, `/api/v1` alias, `docs/API.md` |
| Middleware, custom middleware, error-handling middleware | ✅ | `middleware/*` |
| Validation, sanitization, validation libraries | ✅ | Zod schemas; ObjectId checks; regex escaping; CSV formula neutralisation |
| Authentication basics, JWT, password hashing | ✅ | httpOnly JWT cookie (Bearer also accepted), bcrypt in a model hook |
| Auth middleware, protected routes, role-based access | ✅ | `middleware/auth.js`, `services/access.service.js`; 65 route checks + role tests |
| File upload, Multer | ✅ | Uploads, resubmission, versioned downloads |
| Cloud storage introduction | ❌ | Files are stored on local disk / a Docker volume |
| Testing APIs with Postman | ✅ | `docs/postman/` collection + environment; replayed by `npm run verify:postman` (71 requests) |

## Unit 5: MongoDB and Mongoose

| Topic | Status | Where |
|---|---|---|
| MongoDB setup | ✅ | In-memory MongoDB for dev/tests; local MongoDB supported |
| MongoDB Atlas | 🟡 | Supported via `MONGODB_URI`; the developer's Atlas cluster rejected this machine's IP, so it was not exercised |
| CRUD, Mongoose setup, schemas, models, validation | ✅ | 11 models in `server/src/models` |
| Find, populate | ✅ | Throughout |
| Aggregation | ✅ | Teacher analytics, attendance summaries, admin overview |
| Indexing, compound indexes, performance | ✅ / 🟡 | Unique, compound, multikey, partial and TTL indexes ✅; no measured query plans 🟡 |
| Mongoose middleware, virtuals, static methods | ✅ | `pre('save')` password hashing; `isOverdue`, `percentage` virtuals; `Course.isTaughtBy`, `submission.isLocked()` |
| Relationships, referencing vs embedding | ✅ | Documented with reasons in `docs/DATABASE.md` |
| Error handling, custom errors | ✅ | Cast/validation/duplicate-key errors mapped to 400/409 |

## Unit 6: React

| Topic | Status | Where |
|---|---|---|
| Setup, JSX, components, props, state | ✅ | `client/src` |
| useState, useEffect, event handling, forms, controlled components | ✅ | All pages |
| Conditional rendering, lists, keys | ✅ | All pages |
| useContext, useReducer, Context API | ✅ | `AuthProvider` (reducer), `NotificationsProvider` |
| Custom hooks | ✅ | `useFetch`, `useAsyncAction`, `useDebouncedValue`, `useAuth`, `useNotifications` |
| React Router, route params, nested routes | ✅ | `/student/assignments/:assignmentId`, `/teacher/courses/:courseId/{students,attendance}` |
| API integration with Axios | ✅ | `lib/api.js` (upload progress via `onUploadProgress`) |
| State management, avoiding prop drilling | ✅ | Context + outlet context |
| Styling in React, Tailwind | ✅ | Design system |

## Unit 7: Full-stack integration

| Topic | Status | Where |
|---|---|---|
| React ↔ Express, CORS, proxy setup | ✅ | Vite proxy; CORS limited to `CLIENT_ORIGIN` |
| Environment variables | ✅ | Zod-validated server env; `VITE_API_TARGET` for the proxy |
| Authentication flow, JWT storage, auth context, protected routes, login/logout | ✅ | httpOnly cookie, `ProtectedRoute`, session restore |
| Role-based UI | ✅ | Separate navigation and pages for student, teacher and admin |
| CRUD full stack, file upload full stack, progress bars | ✅ | Assignments, users, courses, departments, attendance, uploads |
| Search, filters, pagination | ✅ | Users, courses, assignments, notifications, audit log |
| Loading/error states, form validation, error messages | ✅ | Every page; server field errors mapped to inputs |
| Integration testing | 🟡 | API integration tests (Supertest) and component integration tests; no browser end-to-end tests |
| Bug fixing, polishing | ✅ | See commit history (e.g. the assignment visibility fix) |

## Unit 8: Advanced backend and DevOps

| Topic | Status | Where |
|---|---|---|
| Logging, Winston/Morgan, structured logging | ✅ | `utils/logger.js`, `middleware/requestLogger.js` |
| Caching, cache strategies | ✅ | `services/cache.service.js`: read-through cache with TTL; admin overview cached |
| Redis | 🟡 | Redis client wired in (`REDIS_URL`); **not tested** (no Redis server available). The in-memory fallback is tested. |
| Docker basics, Dockerfile, Docker Compose | 🟡 | `Dockerfile`, `client/Dockerfile`, `docker-compose.yml` written; **never built or run** (Docker not installed) |
| CI/CD basics, GitHub Actions | 🟡 | `.github/workflows/ci.yml`; its commands pass locally, but it has **not run on GitHub** |
| Environment configuration | ✅ | `server/.env.example`, startup validation |
| Microservices basics, API gateway, service discovery | 🟡 | Only as Compose: NGINX acts as a reverse proxy in front of the API, and services find each other by name. No separate microservice or gateway. Untested. |
| Deployment, cloud platforms | ❌ | No deployment performed |

## Summary

- Units 3–7 are essentially complete and tested.
- Unit 1–2 gaps: no raw `http` module server, the REPL has no automated test, and no push to GitHub.
- Unit 8 is the weakest: Docker, Redis and CI are configured but unverified; there are no microservices and no deployment.
