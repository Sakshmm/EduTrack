# EduTrack API reference

> Generated from `server/docs/endpoints.mjs` by `npm run docs --prefix server`. Do not edit by hand.

86 endpoints. Every endpoint is also exercised by `server/tests/docs.test.js`.

## Conventions

- **Base URL:** `/api` (also available as `/api/v1`). In development the React app proxies `/api` to `http://localhost:3000`.
- **Authentication:** `POST /api/login` sets an httpOnly `token` cookie (JWT, 7 days). API clients may instead send `Authorization: Bearer <token>`.
  The user's current role and active status are re-checked on every request.
- **Responses:** JSON with `success: true|false`. Errors carry `message`, and validation errors also carry
  `errors: [{ field, message }]`. 500 responses include a `requestId` that matches the server log.
- **Status codes:** 200 OK · 201 Created · 400 validation · 401 not signed in · 403 wrong role · 404 not found *or not visible to you* · 409 conflict · 413 too large · 429 rate limited.
- **Pagination:** list endpoints accept `page` and `limit` and return `pagination: { page, limit, total, totalPages }`.
- **Ids:** every `:id` must be a MongoDB ObjectId (400 otherwise).

### Access levels

| Access | Meaning |
|---|---|
| public | No login required |
| any | Any signed-in user (results are scoped to the user) |
| student | Students |
| teacher | Teachers |
| admin | Administrators |
| course teacher | Teachers of that course (others get 404) |
| owner | The user who owns the resource |

## Health

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | public | Liveness/readiness probe: database state and uptime. |

## Authentication

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/login` | public | Sign in. Sets the httpOnly `token` cookie (7 days). Rate limited per IP. 401 for an unknown email or a wrong password (same message); 403 for a disabled account or the wrong role. |
| `GET` | `/api/me` | any | The signed-in user's profile. |
| `POST` | `/api/logout` | public | Clear the session cookie. |

**`POST /api/login`** request body:

```json
{
  "email": "{{adminEmail}}",
  "password": "{{password}}",
  "role": "admin"
}
```

## Admin

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/overview` | admin | Institution-wide counts and the 8 most recent audit entries. |
| `GET` | `/api/admin/system` | admin | System health: Node.js runtime (process/os/perf_hooks), event-loop delay and utilisation, memory, host, database ping, cache backend. |
| `GET` | `/api/admin/system/event-loop-demo` | admin | Runs a real event-loop ordering experiment (sync, nextTick, promise, setImmediate, setTimeout) and returns the observed order. |
| `GET` | `/api/admin/users` | admin | List accounts. Search by name/email, filter by role, department and status; paginated. |
| `POST` | `/api/admin/users` | admin | Create an account. The password is hashed by the User model's pre-save hook. 409 if the email exists. |
| `PATCH` | `/api/admin/users/:newUserId` | admin | Update name, role, department, active flag, or reset the password. Takes effect on the user's next request. 400 if an admin tries to demote or deactivate themselves. |
| `GET` | `/api/admin/audit-logs` | admin | Audit trail of administrative changes (365-day retention). Filter by action prefix. |

**`POST /api/admin/users`** request body:

```json
{
  "name": "Postman Student",
  "email": "postman.{{$timestamp}}@example.com",
  "password": "Welcome123",
  "role": "student",
  "departmentId": null
}
```

**`PATCH /api/admin/users/:newUserId`** request body:

```json
{
  "isActive": false
}
```

## Departments

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/departments` | any | All departments with their course counts. |
| `POST` | `/api/departments` | admin | Create a department. 409 if the name or code exists. |
| `PATCH` | `/api/departments/:departmentId` | admin | Update a department. |
| `DELETE` | `/api/departments/:departmentId` | admin | Delete a department. 409 while courses or users belong to it. Returns 409 in this workflow (the course still exists). |

**`POST /api/departments`** request body:

```json
{
  "name": "Postman Dept {{$timestamp}}",
  "code": "PM-{{$randomInt}}",
  "description": "Created from Postman"
}
```

**`PATCH /api/departments/:departmentId`** request body:

```json
{
  "description": "Updated from Postman"
}
```

## Directory

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/directory/teachers` | admin | Teacher picker: id, name, email (max 20). |
| `GET` | `/api/directory/students` | teacher, admin | Student picker for enrollment. |

## Courses

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/courses` | admin | Create a course in a department, with its teachers. |
| `PATCH` | `/api/courses/:courseId` | admin | Update a course (including teachers, or isActive: false to retire it). |
| `POST` | `/api/courses/:courseId/enrollments` | admin, course teacher | Enroll students (idempotent; re-activates dropped enrollments). Students are notified. |
| `GET` | `/api/courses` | any | Courses visible to the user (admin: all; teacher: taught; student: enrolled). Search, department filter, status filter, pagination. |
| `GET` | `/api/courses/:courseId` | any | One course with student and assignment counts (404 if not visible). |
| `GET` | `/api/courses/:courseId/students` | admin, course teacher | Course roster (?status=dropped for removed students). |
| `DELETE` | `/api/courses/:courseId/enrollments/:studentId` | admin, course teacher | Remove a student from a course (status becomes dropped; history is kept). |
| `DELETE` | `/api/courses/:courseId` | admin | Delete a course. 409 while it has enrollments or assignments (deactivate it instead). Returns 409 in this workflow because the course has an assignment. |

**`POST /api/courses`** request body:

```json
{
  "code": "PM{{$timestamp}}",
  "title": "Postman Course",
  "departmentId": "{{departmentId}}",
  "teacherIds": [
    "{{teacherId}}"
  ],
  "credits": 3,
  "semester": "Semester 5"
}
```

**`PATCH /api/courses/:courseId`** request body:

```json
{
  "description": "Updated from Postman"
}
```

**`POST /api/courses/:courseId/enrollments`** request body:

```json
{
  "studentIds": [
    "{{studentId}}"
  ]
}
```

## Notifications

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/notifications/announcements` | admin, course teacher | Send an announcement. Admins: audience all|students|teachers or a courseId. Teachers: courseId of their own course only. |
| `POST` | `/api/notifications/jobs/deadline-reminders` | admin | Run the deadline-reminder job now (it also runs every 30 minutes). |
| `GET` | `/api/notifications` | any | Own notifications, newest first, with unread count. ?unread=true, page, limit (≤ 50). |
| `GET` | `/api/notifications/unread-count` | any | Unread count (for the header bell). |
| `PATCH` | `/api/notifications/:notificationId/read` | owner | Mark one as read (404 if not yours). |
| `PATCH` | `/api/notifications/read-all` | any | Mark all own notifications as read. |
| `DELETE` | `/api/notifications/:notificationId` | owner | Delete one (404 if not yours). |

**`POST /api/notifications/announcements`** request body:

```json
{
  "audience": "teachers",
  "title": "Staff meeting on Friday",
  "message": "Room 204, 3 pm"
}
```

## Teacher tools

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/teacher/support` | teacher | Students who may need academic support across the teacher's courses (?courseId), with a rule-based risk score and reasons. |
| `POST` | `/api/teacher/support/:studentId/message` | teacher | Send a private support message to a student in one of the teacher's courses (delivered as a notification). |
| `GET` | `/api/teacher/analytics` | teacher | Per-assignment audience, submissions, pending, graded, late and average percentage (aggregation). |

**`POST /api/teacher/support/:studentId/message`** request body:

```json
{
  "message": "Let's meet after class to go over the last assignment."
}
```

## Assignments

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/assignments` | teacher | Publish an assignment. courseId must be a course you teach (null = visible to all your courses' students). The audience is notified. |
| `PATCH` | `/api/assignments/:assignmentId` | teacher, admin | Edit (owner or admin). Moving the deadline notifies students. Course cannot change after submissions; maxMarks cannot drop below an existing grade. |
| `GET` | `/api/assignments` | any | Assignments visible to the user. Students: their enrolled courses only. Filters: courseId, q, when=upcoming|overdue, sort; ?page enables pagination. |
| `GET` | `/api/assignments/:assignmentId` | any | One assignment (404 outside the user's scope). Students also get `mySubmission`. |
| `POST` | `/api/assignments/:assignmentId/upload` | student | Submit a file (multipart field `assignmentFile`: PDF, DOCX or TXT, ≤ 10 MB, content verified by magic bytes). |
| `POST` | `/api/assignments/:assignmentId/submit` | student | Mark as submitted without a file (400 if already submitted). In this workflow it returns 400 because the upload above already submitted. |
| `GET` | `/api/assignments/:assignmentId/submissions` | teacher, admin | All submissions for an assignment (owner teacher or admin), with grades and versions. |
| `GET` | `/api/assignments/:assignmentId/similarity` | teacher, admin | Pairwise Jaccard word-set similarity of submitted files. A screening signal, not proof of plagiarism. |
| `GET` | `/api/assignments/:assignmentId/grades.csv` | teacher, admin | Streamed CSV grade export (cursor → Readable → pipeline); spreadsheet formulas neutralised. |
| `DELETE` | `/api/assignments/:assignmentId` | teacher, admin | Delete (owner or admin). 409 once any student has submitted. Returns 409 in this workflow because a submission exists. |

**`POST /api/assignments`** request body:

```json
{
  "title": "Postman assignment",
  "description": "Created from Postman",
  "dueDate": "{{dueDate}}",
  "courseId": "{{courseId}}",
  "maxMarks": 50,
  "allowLateSubmissions": true
}
```

**`PATCH /api/assignments/:assignmentId`** request body:

```json
{
  "description": "Updated from Postman"
}
```

**`POST /api/assignments/:assignmentId/upload`** request (multipart/form-data):

```
assignmentFile: <file.pdf | file.docx | file.txt>
```

## Attendance

| Method | Path | Access | Description |
|---|---|---|---|
| `PUT` | `/api/courses/:courseId/attendance/:date` | admin, course teacher | Create or replace the register for a day (YYYY-MM-DD). Only enrolled students; absent students are notified once. |
| `GET` | `/api/courses/:courseId/attendance` | admin, course teacher | Sessions with per-day totals. Optional ?from=&to= (YYYY-MM-DD). |
| `GET` | `/api/courses/:courseId/attendance/summary` | admin, course teacher | Per-student totals and percentage, lowest first. |
| `GET` | `/api/courses/:courseId/attendance/:date` | admin, course teacher | One day's register merged with the roster (unmarked students have status null). |
| `DELETE` | `/api/courses/:courseId/attendance/:date` | admin, course teacher | Delete a day's register. |

**`PUT /api/courses/:courseId/attendance/:date`** request body:

```json
{
  "topic": "Streams",
  "records": [
    {
      "studentId": "{{studentId}}",
      "status": "present"
    }
  ]
}
```

## Submissions

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/submissions/:submissionId/resubmit` | owner | Upload a new version (until reviewed/graded, max 5 attempts). The previous version stays downloadable. |
| `GET` | `/api/my-submissions` | student | The student's submissions with status, grade and course. |
| `GET` | `/api/submissions/:submissionId` | owner, teacher, admin | Submission detail with version history (student owner, the assignment's teacher, or admin). |
| `GET` | `/api/submissions/:submissionId/download` | owner, teacher, admin | Download the current file, or an earlier version with ?attempt=N (streamed). |
| `PATCH` | `/api/submissions/:submissionId/grade` | teacher, admin | Grade (score ≤ the assignment's maxMarks) with optional feedback. Locks the submission; the student is notified. |
| `PATCH` | `/api/submissions/:submissionId/feedback` | teacher, admin | Feedback only (also accepts PUT for older clients). |

**`POST /api/submissions/:submissionId/resubmit`** request (multipart/form-data):

```
assignmentFile: <file.pdf | file.docx | file.txt>
```

**`PATCH /api/submissions/:submissionId/grade`** request body:

```json
{
  "score": 42,
  "feedback": "Well structured"
}
```

**`PATCH /api/submissions/:submissionId/feedback`** request body:

```json
{
  "feedback": "See comments in class."
}
```

## Student tools

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/student/attendance` | student | Own attendance per course and overall. |
| `GET` | `/api/student/deadline-risks` | student | Risk score per visible assignment (rule-based, by hours left). |
| `POST` | `/api/student/study-plan` | student | Greedy study plan for pending assignments within the available hours (1–16). |
| `POST` | `/api/student/focus-sessions` | student | Record a completed focus session (1–600 minutes). |
| `GET` | `/api/student/productivity` | student | Focus minutes today, this week, all time, and per day. |
| `GET` | `/api/student/analytics` | student | Learning analytics for ?range=week|month: study minutes per day, period vs previous period, completion and attendance trends, grades by course, streaks, recommendations. |
| `GET` | `/api/student/calendar` | student | Productivity calendar for ?month=YYYY-MM: deadlines, submissions, attendance and focus minutes per day. |

**`POST /api/student/study-plan`** request body:

```json
{
  "availableHours": 4
}
```

**`POST /api/student/focus-sessions`** request body:

```json
{
  "durationMinutes": 25
}
```

## Profile

| Method | Path | Access | Description |
|---|---|---|---|
| `PATCH` | `/api/me` | any | Update own name and preferences (daily focus goal). Email and role are admin-managed. |
| `POST` | `/api/me/password` | any | Change own password (requires the current password; rate limited). Returns 400 in this workflow: the current password is deliberately wrong so the demo account keeps its password. |

**`PATCH /api/me`** request body:

```json
{
  "preferences": {
    "dailyFocusGoalMinutes": 90
  }
}
```

**`POST /api/me/password`** request body:

```json
{
  "currentPassword": "wrong-on-purpose",
  "newPassword": "NewPassword123"
}
```

## Study rooms

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/study-rooms` | student | Create a study room (optionally linked to an enrolled course); returns an 8-character join code. |
| `GET` | `/api/study-rooms` | student | Rooms the student is a member of, with progress. |
| `GET` | `/api/study-rooms/:roomId` | student | Room detail: members, tasks, resources (404 for non-members). |
| `POST` | `/api/study-rooms/join` | student | Join a room with its code (max 30 members). Returns 409 in this workflow: the creator is already a member. |
| `POST` | `/api/study-rooms/:roomId/messages` | student | Post a discussion message. |
| `GET` | `/api/study-rooms/:roomId/messages` | student | Messages newest first; cursor pagination with ?before=<createdAt>&limit. |
| `POST` | `/api/study-rooms/:roomId/tasks` | student | Add a group task (assignee must be a member). |
| `PATCH` | `/api/study-rooms/:roomId/tasks/:taskId` | student | Update a task (done, title, assignee). |
| `POST` | `/api/study-rooms/:roomId/resources` | student | Share a link (http/https only) or a note. |
| `DELETE` | `/api/study-rooms/:roomId/resources/:resourceId` | student | Remove a resource (whoever shared it, or the owner). |
| `DELETE` | `/api/study-rooms/:roomId/tasks/:taskId` | student | Delete a task (its creator, or the owner). |
| `POST` | `/api/study-rooms/:roomId/leave` | student | Leave the room; ownership passes to the longest-standing member, and an empty room is deleted. |
| `DELETE` | `/api/study-rooms/:roomId` | student | Delete the room (owner only). Returns 404 in this workflow: the room was deleted when its last member left. |

**`POST /api/study-rooms`** request body:

```json
{
  "name": "Postman revision room",
  "description": "Created from Postman",
  "courseId": null
}
```

**`POST /api/study-rooms/join`** request body:

```json
{
  "code": "{{joinCode}}"
}
```

**`POST /api/study-rooms/:roomId/messages`** request body:

```json
{
  "body": "Shall we revise streams first?"
}
```

**`POST /api/study-rooms/:roomId/tasks`** request body:

```json
{
  "title": "Summarise chapter 3"
}
```

**`PATCH /api/study-rooms/:roomId/tasks/:taskId`** request body:

```json
{
  "done": true
}
```

**`POST /api/study-rooms/:roomId/resources`** request body:

```json
{
  "title": "Node streams docs",
  "url": "https://nodejs.org/api/stream.html"
}
```

## AI Copilot (demo mode)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/copilot/status` | student | Active provider (demo), its disclaimer, and the student context used (courses, pending assignments). |
| `POST` | `/api/copilot/ask` | student | mode: explain {question} | quiz {topic} | summarize {text} | plan {hours}. Demo provider: curated explanations and quizzes, extractive summaries, plans from real deadlines. Responses carry mode: "demo". |

**`POST /api/copilot/ask`** request body:

```json
{
  "mode": "explain",
  "question": "How does the event loop work?"
}
```

## Placement readiness

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/placement` | student | Own profile, weighted readiness report with skill gaps, weekly goal progress and 8-week history. |
| `PUT` | `/api/placement` | student | Set target role and weekly goal. |
| `POST` | `/api/placement/skills` | student | Add a self-assessed skill (level 0–5). |
| `PATCH` | `/api/placement/skills/:skillId` | student | Update a skill level or name. |
| `POST` | `/api/placement/practice` | student | Log practice (problems and/or minutes); keeps the newest 500 entries. |
| `DELETE` | `/api/placement/skills/:skillId` | student | Remove a skill. |

**`PUT /api/placement`** request body:

```json
{
  "targetRole": "Backend Developer",
  "weeklyGoal": {
    "problems": 15,
    "minutes": 240
  }
}
```

**`POST /api/placement/skills`** request body:

```json
{
  "name": "Graphs",
  "category": "DSA",
  "level": 3
}
```

**`PATCH /api/placement/skills/:skillId`** request body:

```json
{
  "level": 4
}
```

**`POST /api/placement/practice`** request body:

```json
{
  "category": "DSA",
  "problems": 5,
  "minutes": 60
}
```

