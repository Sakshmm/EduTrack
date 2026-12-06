/**
 * Single source of truth for the API reference (docs/API.md) and the
 * Postman collection (docs/postman/). Regenerate both with:
 *
 *   npm run docs --prefix server
 *
 * tests/docs.test.js calls every endpoint listed here against the real app,
 * so a documented route that does not exist fails the test suite.
 *
 * Order = the Postman workflow (admin sets up → teacher publishes →
 * student submits → teacher grades …); `as` is the role the Postman request
 * runs as. `group` is the section of API.md the endpoint is listed under.
 *
 * Fields: group, method, path (relative to /api), roles, summary, as,
 *   query, body, file (multipart field name), save ({ variable: "json.path" }),
 *   notes.
 */

export const ROLES_LEGEND = {
    public: "No login required",
    any: "Any signed-in user (results are scoped to the user)",
    student: "Students",
    teacher: "Teachers",
    admin: "Administrators",
    "course-teacher": "Teachers of that course (others get 404)",
    owner: "The user who owns the resource"
};

export const endpoints = [
    /* ---------- Health & auth ---------- */
    { group: "Health", method: "GET", path: "/health", roles: ["public"], as: "admin", summary: "Liveness/readiness probe: database state and uptime." },

    { group: "Authentication", method: "POST", path: "/login", roles: ["public"], as: "admin",
        summary: "Sign in. Sets the httpOnly `token` cookie (7 days). Rate limited per IP.",
        body: { email: "{{adminEmail}}", password: "{{password}}", role: "admin" },
        notes: "401 for an unknown email or a wrong password (same message); 403 for a disabled account or the wrong role." },
    { group: "Authentication", method: "GET", path: "/me", roles: ["any"], as: "admin", summary: "The signed-in user's profile." },

    /* ---------- Admin setup ---------- */
    { group: "Admin", method: "GET", path: "/admin/overview", roles: ["admin"], as: "admin", summary: "Institution-wide counts and the 8 most recent audit entries." },
    { group: "Admin", method: "GET", path: "/admin/users", roles: ["admin"], as: "admin",
        summary: "List accounts. Search by name/email, filter by role, department and status; paginated.",
        query: { role: "teacher", q: "teacher@demo", status: "all", page: 1, limit: 20 },
        save: { teacherId: "users.0.id" } },
    { group: "Admin", method: "GET", path: "/admin/users", roles: ["admin"], as: "admin", summary: "(Postman) Look up the demo student's id.",
        query: { role: "student", q: "student@demo" }, save: { studentId: "users.0.id" }, postmanOnly: true },
    { group: "Admin", method: "POST", path: "/admin/users", roles: ["admin"], as: "admin",
        summary: "Create an account. The password is hashed by the User model's pre-save hook.",
        body: { name: "Postman Student", email: "postman.{{$timestamp}}@example.com", password: "Welcome123", role: "student", departmentId: null },
        save: { newUserId: "user.id" }, notes: "409 if the email exists." },
    { group: "Admin", method: "PATCH", path: "/admin/users/:newUserId", roles: ["admin"], as: "admin",
        summary: "Update name, role, department, active flag, or reset the password. Takes effect on the user's next request.",
        body: { isActive: false }, notes: "400 if an admin tries to demote or deactivate themselves." },
    { group: "Admin", method: "GET", path: "/admin/audit-logs", roles: ["admin"], as: "admin",
        summary: "Audit trail of administrative changes (365-day retention). Filter by action prefix.", query: { action: "user.", page: 1 } },

    { group: "Departments", method: "GET", path: "/departments", roles: ["any"], as: "admin", summary: "All departments with their course counts." },
    { group: "Departments", method: "POST", path: "/departments", roles: ["admin"], as: "admin", summary: "Create a department.",
        body: { name: "Postman Dept {{$timestamp}}", code: "PM-{{$randomInt}}", description: "Created from Postman" },
        save: { departmentId: "department.id" }, notes: "409 if the name or code exists." },
    { group: "Departments", method: "PATCH", path: "/departments/:departmentId", roles: ["admin"], as: "admin", summary: "Update a department.",
        body: { description: "Updated from Postman" } },

    { group: "Directory", method: "GET", path: "/directory/teachers", roles: ["admin"], as: "admin", summary: "Teacher picker: id, name, email (max 20).", query: { q: "" } },

    { group: "Courses", method: "POST", path: "/courses", roles: ["admin"], as: "admin", summary: "Create a course in a department, with its teachers.",
        body: { code: "PM{{$timestamp}}", title: "Postman Course", departmentId: "{{departmentId}}", teacherIds: ["{{teacherId}}"], credits: 3, semester: "Semester 5" },
        save: { courseId: "course.id" } },
    { group: "Courses", method: "PATCH", path: "/courses/:courseId", roles: ["admin"], as: "admin",
        summary: "Update a course (including teachers, or isActive: false to retire it).", body: { description: "Updated from Postman" } },
    { group: "Courses", method: "POST", path: "/courses/:courseId/enrollments", roles: ["admin", "course-teacher"], as: "admin",
        summary: "Enroll students (idempotent; re-activates dropped enrollments). Students are notified.",
        body: { studentIds: ["{{studentId}}"] } },

    { group: "Notifications", method: "POST", path: "/notifications/announcements", roles: ["admin", "course-teacher"], as: "admin",
        summary: "Send an announcement. Admins: audience all|students|teachers or a courseId. Teachers: courseId of their own course only.",
        body: { audience: "teachers", title: "Staff meeting on Friday", message: "Room 204, 3 pm" } },
    { group: "Notifications", method: "POST", path: "/notifications/jobs/deadline-reminders", roles: ["admin"], as: "admin",
        summary: "Run the deadline-reminder job now (it also runs every 30 minutes)." },

    /* ---------- Teacher ---------- */
    { group: "Authentication", method: "POST", path: "/login", roles: ["public"], as: "teacher", summary: "Sign in as the demo teacher.",
        body: { email: "{{teacherEmail}}", password: "{{password}}", role: "teacher" }, postmanOnly: true },

    { group: "Courses", method: "GET", path: "/courses", roles: ["any"], as: "teacher",
        summary: "Courses visible to the user (admin: all; teacher: taught; student: enrolled). Search, department filter, status filter, pagination.",
        query: { q: "", status: "active", page: 1, limit: 20 } },
    { group: "Courses", method: "GET", path: "/courses/:courseId", roles: ["any"], as: "teacher", summary: "One course with student and assignment counts (404 if not visible)." },
    { group: "Courses", method: "GET", path: "/courses/:courseId/students", roles: ["admin", "course-teacher"], as: "teacher",
        summary: "Course roster (?status=dropped for removed students)." },
    { group: "Directory", method: "GET", path: "/directory/students", roles: ["teacher", "admin"], as: "teacher", summary: "Student picker for enrollment.", query: { q: "demo" } },

    { group: "Assignments", method: "POST", path: "/assignments", roles: ["teacher"], as: "teacher",
        summary: "Publish an assignment. courseId must be a course you teach (null = visible to all your courses' students). The audience is notified.",
        body: { title: "Postman assignment", description: "Created from Postman", dueDate: "{{dueDate}}", courseId: "{{courseId}}", maxMarks: 50, allowLateSubmissions: true },
        save: { assignmentId: "assignment.id" } },
    { group: "Assignments", method: "PATCH", path: "/assignments/:assignmentId", roles: ["teacher", "admin"], as: "teacher",
        summary: "Edit (owner or admin). Moving the deadline notifies students. Course cannot change after submissions; maxMarks cannot drop below an existing grade.",
        body: { description: "Updated from Postman" } },
    { group: "Attendance", method: "PUT", path: "/courses/:courseId/attendance/:date", roles: ["admin", "course-teacher"], as: "teacher",
        summary: "Create or replace the register for a day (YYYY-MM-DD). Only enrolled students; absent students are notified once.",
        body: { topic: "Streams", records: [{ studentId: "{{studentId}}", status: "present" }] } },
    { group: "Attendance", method: "GET", path: "/courses/:courseId/attendance", roles: ["admin", "course-teacher"], as: "teacher",
        summary: "Sessions with per-day totals. Optional ?from=&to= (YYYY-MM-DD)." },
    { group: "Attendance", method: "GET", path: "/courses/:courseId/attendance/summary", roles: ["admin", "course-teacher"], as: "teacher",
        summary: "Per-student totals and percentage, lowest first." },
    { group: "Attendance", method: "GET", path: "/courses/:courseId/attendance/:date", roles: ["admin", "course-teacher"], as: "teacher",
        summary: "One day's register merged with the roster (unmarked students have status null)." },

    /* ---------- Student ---------- */
    { group: "Authentication", method: "POST", path: "/login", roles: ["public"], as: "student", summary: "Sign in as the demo student.",
        body: { email: "{{studentEmail}}", password: "{{password}}", role: "student" }, postmanOnly: true },

    { group: "Assignments", method: "GET", path: "/assignments", roles: ["any"], as: "student",
        summary: "Assignments visible to the user. Students: their enrolled courses only. Filters: courseId, q, when=upcoming|overdue, sort; ?page enables pagination.",
        query: { when: "all", sort: "dueDate" } },
    { group: "Assignments", method: "GET", path: "/assignments/:assignmentId", roles: ["any"], as: "student",
        summary: "One assignment (404 outside the user's scope). Students also get `mySubmission`." },
    { group: "Assignments", method: "POST", path: "/assignments/:assignmentId/upload", roles: ["student"], as: "student",
        summary: "Submit a file (multipart field `assignmentFile`: PDF, DOCX or TXT, ≤ 10 MB, content verified by magic bytes).",
        file: "assignmentFile", save: { submissionId: "submission.id" } },
    { group: "Submissions", method: "POST", path: "/submissions/:submissionId/resubmit", roles: ["owner"], as: "student",
        summary: "Upload a new version (until reviewed/graded, max 5 attempts). The previous version stays downloadable.", file: "assignmentFile" },
    { group: "Assignments", method: "POST", path: "/assignments/:assignmentId/submit", roles: ["student"], as: "student",
        summary: "Mark as submitted without a file (400 if already submitted).", notes: "In this workflow it returns 400 because the upload above already submitted." },
    { group: "Submissions", method: "GET", path: "/my-submissions", roles: ["student"], as: "student", summary: "The student's submissions with status, grade and course." },
    { group: "Submissions", method: "GET", path: "/submissions/:submissionId", roles: ["owner", "teacher", "admin"], as: "student",
        summary: "Submission detail with version history (student owner, the assignment's teacher, or admin)." },
    { group: "Student tools", method: "GET", path: "/student/attendance", roles: ["student"], as: "student", summary: "Own attendance per course and overall." },
    { group: "Student tools", method: "GET", path: "/student/deadline-risks", roles: ["student"], as: "student", summary: "Risk score per visible assignment (rule-based, by hours left)." },
    { group: "Student tools", method: "POST", path: "/student/study-plan", roles: ["student"], as: "student",
        summary: "Greedy study plan for pending assignments within the available hours (1–16).", body: { availableHours: 4 } },
    { group: "Student tools", method: "POST", path: "/student/focus-sessions", roles: ["student"], as: "student",
        summary: "Record a completed focus session (1–600 minutes).", body: { durationMinutes: 25 } },
    { group: "Student tools", method: "GET", path: "/student/productivity", roles: ["student"], as: "student", summary: "Focus minutes today, this week, all time, and per day." },
    { group: "AI Copilot (demo mode)", method: "GET", path: "/copilot/status", roles: ["student"], as: "student",
        summary: "Active provider (demo), its disclaimer, and the student context used (courses, pending assignments)." },
    { group: "AI Copilot (demo mode)", method: "POST", path: "/copilot/ask", roles: ["student"], as: "student",
        summary: "mode: explain {question} | quiz {topic} | summarize {text} | plan {hours}. Demo provider: curated explanations and quizzes, extractive summaries, plans from real deadlines. Responses carry mode: \"demo\".",
        body: { mode: "explain", question: "How does the event loop work?" } },
    { group: "Placement readiness", method: "GET", path: "/placement", roles: ["student"], as: "student",
        summary: "Own profile, weighted readiness report with skill gaps, weekly goal progress and 8-week history." },
    { group: "Placement readiness", method: "PUT", path: "/placement", roles: ["student"], as: "student",
        summary: "Set target role and weekly goal.", body: { targetRole: "Backend Developer", weeklyGoal: { problems: 15, minutes: 240 } } },
    { group: "Placement readiness", method: "POST", path: "/placement/skills", roles: ["student"], as: "student",
        summary: "Add a self-assessed skill (level 0–5).", body: { name: "Graphs", category: "DSA", level: 3 }, save: { skillId: "profile.skills.0.id" } },
    { group: "Placement readiness", method: "PATCH", path: "/placement/skills/:skillId", roles: ["student"], as: "student",
        summary: "Update a skill level or name.", body: { level: 4 } },
    { group: "Placement readiness", method: "POST", path: "/placement/practice", roles: ["student"], as: "student",
        summary: "Log practice (problems and/or minutes); keeps the newest 500 entries.", body: { category: "DSA", problems: 5, minutes: 60 } },
    { group: "Placement readiness", method: "DELETE", path: "/placement/skills/:skillId", roles: ["student"], as: "student", summary: "Remove a skill." },
    { group: "Notifications", method: "GET", path: "/notifications", roles: ["any"], as: "student",
        summary: "Own notifications, newest first, with unread count. ?unread=true, page, limit (≤ 50).",
        query: { page: 1, limit: 20 }, save: { notificationId: "notifications.0.id" } },
    { group: "Notifications", method: "GET", path: "/notifications/unread-count", roles: ["any"], as: "student", summary: "Unread count (for the header bell)." },
    { group: "Notifications", method: "PATCH", path: "/notifications/:notificationId/read", roles: ["owner"], as: "student", summary: "Mark one as read (404 if not yours)." },
    { group: "Notifications", method: "PATCH", path: "/notifications/read-all", roles: ["any"], as: "student", summary: "Mark all own notifications as read." },
    { group: "Notifications", method: "DELETE", path: "/notifications/:notificationId", roles: ["owner"], as: "student", summary: "Delete one (404 if not yours)." },

    /* ---------- Teacher grading ---------- */
    { group: "Authentication", method: "POST", path: "/login", roles: ["public"], as: "teacher", summary: "Sign in as the demo teacher again.",
        body: { email: "{{teacherEmail}}", password: "{{password}}", role: "teacher" }, postmanOnly: true },

    { group: "Assignments", method: "GET", path: "/assignments/:assignmentId/submissions", roles: ["teacher", "admin"], as: "teacher",
        summary: "All submissions for an assignment (owner teacher or admin), with grades and versions." },
    { group: "Submissions", method: "GET", path: "/submissions/:submissionId/download", roles: ["owner", "teacher", "admin"], as: "teacher",
        summary: "Download the current file, or an earlier version with ?attempt=N (streamed).", query: { attempt: 1 } },
    { group: "Submissions", method: "PATCH", path: "/submissions/:submissionId/grade", roles: ["teacher", "admin"], as: "teacher",
        summary: "Grade (score ≤ the assignment's maxMarks) with optional feedback. Locks the submission; the student is notified.",
        body: { score: 42, feedback: "Well structured" } },
    { group: "Submissions", method: "PATCH", path: "/submissions/:submissionId/feedback", roles: ["teacher", "admin"], as: "teacher",
        summary: "Feedback only (also accepts PUT for older clients).", body: { feedback: "See comments in class." } },
    { group: "Assignments", method: "GET", path: "/assignments/:assignmentId/similarity", roles: ["teacher", "admin"], as: "teacher",
        summary: "Pairwise Jaccard word-set similarity of submitted files. A screening signal, not proof of plagiarism." },
    { group: "Assignments", method: "GET", path: "/assignments/:assignmentId/grades.csv", roles: ["teacher", "admin"], as: "teacher",
        summary: "Streamed CSV grade export (cursor → Readable → pipeline); spreadsheet formulas neutralised." },
    { group: "Teacher tools", method: "GET", path: "/teacher/analytics", roles: ["teacher"], as: "teacher",
        summary: "Per-assignment audience, submissions, pending, graded, late and average percentage (aggregation)." },
    { group: "Notifications", method: "POST", path: "/notifications/announcements", roles: ["admin", "course-teacher"], as: "teacher",
        summary: "(Postman) Teacher announcement to their course.", body: { courseId: "{{courseId}}", title: "Lab moved to room 4" }, postmanOnly: true },

    /* ---------- Cleanup & destructive endpoints ---------- */
    { group: "Attendance", method: "DELETE", path: "/courses/:courseId/attendance/:date", roles: ["admin", "course-teacher"], as: "teacher", summary: "Delete a day's register." },
    { group: "Assignments", method: "DELETE", path: "/assignments/:assignmentId", roles: ["teacher", "admin"], as: "teacher",
        summary: "Delete (owner or admin). 409 once any student has submitted.", notes: "Returns 409 in this workflow because a submission exists." },

    { group: "Authentication", method: "POST", path: "/login", roles: ["public"], as: "admin", summary: "Sign in as the demo admin again.",
        body: { email: "{{adminEmail}}", password: "{{password}}", role: "admin" }, postmanOnly: true },
    { group: "Courses", method: "DELETE", path: "/courses/:courseId/enrollments/:studentId", roles: ["admin", "course-teacher"], as: "admin",
        summary: "Remove a student from a course (status becomes dropped; history is kept)." },
    { group: "Courses", method: "DELETE", path: "/courses/:courseId", roles: ["admin"], as: "admin",
        summary: "Delete a course. 409 while it has enrollments or assignments (deactivate it instead).",
        notes: "Returns 409 in this workflow because the course has an assignment." },
    { group: "Departments", method: "DELETE", path: "/departments/:departmentId", roles: ["admin"], as: "admin",
        summary: "Delete a department. 409 while courses or users belong to it.", notes: "Returns 409 in this workflow (the course still exists)." },
    { group: "Authentication", method: "POST", path: "/logout", roles: ["public"], as: "admin", summary: "Clear the session cookie." }
];
