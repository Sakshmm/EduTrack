
# EduTrack – Student & Teacher Management System

## About the Project
EduTrack is a web-based academic management system designed to help students and teachers manage assignments, submissions, feedback, and study productivity in one place.

## Features

### Student
- Student Login
- View Assignments
- Submit Assignments (PDF, DOCX, TXT)
- Track Submission Status
- View Teacher Feedback
- Deadline Risk Prediction
- Smart Study Planner
- Focus Timer
- Productivity Tracking

### Teacher
- Teacher Login
- Create Assignments
- View Student Submissions
- Download Submitted Files
- Provide Feedback
- View Analytics
- Similarity Checker

## Technologies Used

- HTML
- CSS
- JavaScript
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication
- Multer
- Mammoth

## Project Structure

```text
StudyFlow/
├── server/                  Express API (Node.js, ES modules)
│   ├── server.js            Entry point: connect DB, listen, graceful shutdown
│   ├── src/
│   │   ├── app.js           Express app factory (middleware order documented)
│   │   ├── config/          Validated env vars (zod), MongoDB connection
│   │   ├── models/          Mongoose models
│   │   ├── modules/         Feature modules: routes → controller (+ schemas)
│   │   │   └── auth/ assignments/ submissions/ student/ teacher/
│   │   ├── services/        Business logic (risk, similarity, storage, ...)
│   │   ├── middleware/      auth/RBAC, validation, uploads, logging, errors
│   │   ├── routes/          API router (/api and /api/v1) + legacy pages
│   │   └── utils/           Logger (Winston), AppError
│   ├── scripts/
│   │   ├── smoke-test.mjs   End-to-end test against an in-memory MongoDB
│   │   └── dev-memory.mjs   Run locally without Atlas (demo accounts)
│   ├── create-user.js       CLI to create student/teacher/admin accounts
│   └── .env.example         Copy to server/.env
├── client/                  React + Vite + Tailwind CSS v4
│   └── src/
│       ├── styles/index.css Design tokens (colours, shadows, type) → Tailwind utilities
│       ├── components/ui/   Design-system components (Button, Card, FormField, Badge, ...)
│       ├── layouts/         AppShell: navy sidebar + responsive drawer
│       ├── context/ hooks/  AuthContext (useReducer), useAuth, useFetch
│       ├── pages/           public/ student/ teacher/ (nested, role-protected routes)
│       └── lib/             API client, formatting, class-name helper
├── legacy/                  Original vanilla-JS pages, served by the server
│   ├── login.html  student.html  teacher.html
│   └── index.html + app.js + api.js   DOM / Promises demo  →  /demo
└── package.json             Convenience scripts for both packages
```

## Installation and Setup

Requires Node.js 20 or newer.

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd StudyFlow
npm run install:all
```

### Configure environment variables

```bash
cp server/.env.example server/.env
```

Then set `MONGODB_URI`, `JWT_SECRET` and `PORT` (default `3000`) in `server/.env`.
If you use MongoDB Atlas, add your current IP under **Atlas → Network Access**,
otherwise the server will fail to connect.

### Run

| Command | What it does |
|---|---|
| `npm run dev:server` | API + legacy pages on http://localhost:3000 using `server/.env` |
| `npm run dev:memory` | Same, but on a throwaway in-memory database with **demo accounts** (no Atlas needed) |
| `npm run dev:client` | React app on http://localhost:5173 (run alongside the server) |
| `npm run smoke` | End-to-end test of every API feature (in-memory database) |
| `npm run test:client` | Frontend unit/integration tests (Vitest + Testing Library) |
| `npm test` | Both of the above |

Create real accounts with `npm run create-user --prefix server`.

### Pages

React app (http://localhost:5173 with `npm run dev:client`):

- `/login` – sign in
- `/student`, `/teacher` – dashboards (the original dashboards, embedded while they are rebuilt)
- `/student/assignments` – assignments with status, search and filters
- `/teacher/analytics` – class submission analytics

Server-rendered legacy pages (http://localhost:3000):

- `/` – login
- `/student.html`, `/teacher.html` – dashboards (require login)
- `/demo` – DOM / Promises demo (local task list + quote API)

## Future Improvements

- Improved recommendation system
- Advanced student performance analytics
- Enhanced assignment similarity detection
- Better mobile responsiveness

## Author

Developed as an academic project.
