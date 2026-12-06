# EduTrack

An academic management and student productivity platform for students, teachers and administrators. It covers courses, enrollments, assignments with versioned submissions, grading, attendance and notifications. It also keeps the original productivity tools: deadline risk, study planner, focus timer and the similarity checker.

Built with **Node.js, Express 5, MongoDB/Mongoose, React 19, Vite and Tailwind CSS v4**.

## What each role can do

**Students**
- See only the assignments of the courses they are enrolled in, with search, filters and status (upcoming, due soon, overdue, submitted, reviewed)
- Submit PDF/DOCX/TXT files with an upload progress bar, resubmit until the work is reviewed (up to 5 versions), and see grades and feedback
- See their courses and attendance per course (warning below 75%)
- Get notifications: new assignments, deadline changes, grades, feedback, absences, 24-hour deadline reminders and announcements
- Use the original dashboard: deadline risk, study planner, focus timer, productivity stats, personal tasks

**Teachers**
- See their courses, manage rosters (search students, enroll, remove) and take attendance per day with a per-student summary
- Create, edit and delete assignments per course, with maximum marks and a late-submission policy
- Grade submissions (score + feedback), download every file version, and run the similarity check
- View class analytics based on each course's roster, with graded counts and average scores
- Send announcements to their own courses

**Administrators**
- Manage accounts: create, change role or department, reset password, deactivate. Changes take effect on the user's next request.
- Manage departments and courses, and assign teachers
- See an institution overview and the audit log of every administrative change
- Send announcements to everyone, all students, all teachers, or a course

Authorization is enforced by the API on every request, not just hidden in the UI. See [docs/API.md](docs/API.md) for the access level of each endpoint.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
      R["React app (Vite)<br/>AuthContext · role-protected routes"]
      L["Legacy pages<br/>student.html / teacher.html"]
    end
    R -- "/api (cookie JWT)" --> A
    L -- "/api" --> A
    subgraph Server["Express API (server/)"]
      A["Middleware<br/>helmet · CORS · rate limit · request id · Morgan"] --> M["Feature modules<br/>routes → zod validation → controllers"]
      M --> S["Services<br/>access rules · storage · similarity · attendance"]
      M -- "domain events (EventEmitter)" --> N["Notification listeners"]
      J["Deadline reminder job (30 min)"] --> N
    end
    S --> D[("MongoDB<br/>11 collections")]
    N --> D
    S --> F[("uploads/ (disk)")]
```

- **Backend:** layered `server/src` (config → middleware → modules → services → models). Validation uses Zod at the edge, errors go through a central handler, and logging is Winston + Morgan with request ids.
- **Data:** see [docs/DATABASE.md](docs/DATABASE.md) for the ER diagram, indexes, and why each relationship is embedded or referenced.
- **Frontend:** a design system in `client/src/components/ui` with Tailwind tokens. Auth state uses `useReducer` + Context. Pages are code-split per route.

## Project structure

```text
StudyFlow/
├── server/                     Express API (Node.js, ES modules)
│   ├── server.js               Entry: connect DB, start HTTP + reminder job, graceful shutdown
│   ├── src/
│   │   ├── app.js              Express app factory
│   │   ├── config/             Validated env vars (zod), MongoDB connection
│   │   ├── models/             User, Department, Course, Enrollment, Assignment, Submission,
│   │   │                       AttendanceSession, Notification, AuditLog, FocusSession
│   │   ├── modules/            auth, admin, departments, courses, attendance, assignments,
│   │   │                       submissions, notifications, directory, student, teacher
│   │   ├── services/           access rules, storage, similarity, deadlines, attendance, audit
│   │   ├── events/             EventEmitter bus + notification listeners
│   │   ├── jobs/               deadline reminders
│   │   ├── middleware/         auth/RBAC, validation, uploads, logging, errors
│   │   └── routes/             /api router + legacy pages
│   ├── tests/                  API tests (node:test + Supertest + in-memory MongoDB)
│   ├── docs/endpoints.mjs      Source of the API reference and Postman collection
│   └── scripts/                dev-memory, seed, smoke test, docs generator, Postman verifier
├── client/                     React + Vite + Tailwind CSS v4
│   └── src/
│       ├── components/ui/      Design system
│       ├── context/ hooks/     Auth + notifications context, useFetch, useAsyncAction, …
│       ├── layouts/            AppShell (sidebar, drawer, notification bell)
│       └── pages/              public/ student/ teacher/ admin/ courses/ shared/
├── legacy/                     Original vanilla-JS pages (still served and working)
├── docs/                       API.md, DATABASE.md, postman/, change records
└── package.json                Scripts for both packages
```

## Getting started

Requires **Node.js 20+**.

```bash
npm run install:all
cp server/.env.example server/.env      # then edit MONGODB_URI and JWT_SECRET
```

Choose a database:

| Option | How |
|---|---|
| **No setup (recommended to try it)** | `npm run dev:memory` starts the API on a throwaway in-memory MongoDB **with demo data**. Nothing is saved. |
| Local MongoDB | `MONGODB_URI=mongodb://127.0.0.1:27017/edutrack` in `server/.env`, then `npm run dev:server` |
| MongoDB Atlas | Paste the connection string into `server/.env`, and allow your IP under **Atlas → Network Access** |

Then, in a second terminal: `npm run dev:client` and open **http://localhost:5173**.

### Demo data and accounts

`npm run dev:memory` includes it automatically. For a real database, run `npm run seed` once. It only adds records labelled "(Demo)" and never modifies existing data.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.edutrack` | `Demo@12345` |
| Teacher | `teacher@demo.edutrack` (also `teacher2@`) | `Demo@12345` |
| Student | `student@demo.edutrack` (also `student2@` … `student4@`) | `Demo@12345` |

To create real accounts, sign in as an admin and use **Users**, or run `npm run create-user --prefix server`. The CLI is the way to create the first admin.

## Scripts (from the repository root)

| Command | What it does |
|---|---|
| `npm run dev:memory` | API on an in-memory DB with demo data (port 3000) |
| `npm run dev:server` | API using `server/.env` |
| `npm run dev:client` | React app on port 5173 (proxies `/api` to 3000) |
| `npm run seed` | Add the demo dataset to the database in `server/.env` |
| `npm test` | Client tests, API tests and the legacy smoke test |
| `npm run test:client` / `npm run test:server` / `npm run smoke` | Each suite on its own |
| `npm run docs` | Regenerate `docs/API.md` and the Postman collection |
| `npm run verify:postman` | Replay the Postman collection against the real app |
| `npm run build:client` | Production build of the React app |

## Testing

| Suite | What it covers | Count |
|---|---|---|
| `server/tests` (node:test + Supertest) | Authorization for every role, validation, visibility rules, CRUD, grading, attendance, notifications, seed validity, and that every documented endpoint exists and requires login | 118 |
| `server/scripts/smoke-test.mjs` | The original features end to end through the real server process (login, legacy dashboards, upload, feedback, download, analytics, security headers) | 66 checks |
| `client` (Vitest + Testing Library) | Auth flow, route guards, data hooks, assignments, upload with progress, attendance register, grading, user management, notifications | 39 |
| `npm run verify:postman` | The 62-request Postman workflow against the real app | 62 requests |

All suites use an in-memory MongoDB and never touch your configured database.

## API documentation and Postman

- [docs/API.md](docs/API.md): every endpoint with method, path, access level and request examples.
- [docs/postman/](docs/postman): collection and environment. Import both, load the demo data, then run the folders in order with the Collection Runner. Newman works too: `npx newman run docs/postman/EduTrack.postman_collection.json -e docs/postman/EduTrack.postman_environment.json --working-dir docs/postman`.

## Security

- bcrypt password hashing (cost 12) in a model hook. Passwords are never selected or serialized.
- JWT in an httpOnly, SameSite=Lax cookie (Secure in production). Role and active status are re-checked on every request.
- Role-based and ownership checks in the API. Out-of-scope ids return 404.
- Zod validation on every body and query. MongoDB ids validated. Search input is regex-escaped.
- Uploads: extension allow-list, 10 MB limit, magic-byte content check, random file names, stored outside the web root.
- `helmet` security headers with a content-security policy, CORS limited to the client origin, login rate limiting.
- Audit log for administrative changes. Secrets only in `server/.env` (git-ignored).

## Legacy pages

The original vanilla-JS pages still work while their features move to React. They are served by the API at `http://localhost:3000`: `/` (login), `/student.html`, `/teacher.html`, and `/demo` (the DOM / Promises demo). The React app embeds the two dashboards as the "Dashboard" page of each role.
