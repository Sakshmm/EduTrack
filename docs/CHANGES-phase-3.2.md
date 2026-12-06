# Phase 3.2 change record

Every file added, modified or deleted between the checkpoint tag `checkpoint/pre-phase-3.2` and the end of Phase 3.2,
generated from `git diff --name-status`. To see any change: `git diff checkpoint/pre-phase-3.2 -- <file>`.

**78 added · 33 modified · 0 deleted.** No working file was deleted in this phase.

Commits in this phase (oldest first):

| Commit | Module |
|---|---|
| `e88012c` | Checkpoint before Phase 3.2 (tag `checkpoint/pre-phase-3.2`) |
| `aa1397b` | A: departments, courses, enrollments, admin role, audit log |
| `f4cc0c2` | B: enrollment-scoped assignments, full CRUD, grading, submission history |
| `6cdfcdb` | C: attendance |
| `e0551b2` | D: event-driven notifications, announcements, deadline reminders |
| `57b76b6` | Demo seed data |
| `6670054` | E: admin, teacher and student screens |
| (this commit) | F: API reference, database schema, Postman collection, README, this record |

## Modified files

| File | Change |
|---|---|
| `README.md` | Rewritten for Phase 3.2: roles, architecture, setup options, demo accounts, scripts, test counts, security. |
| `client/.oxlintrc.json` | Turn off the fast-refresh export rule for test files only. |
| `client/src/App.jsx` | Routes for every new page (admin, teacher, student, shared, nested course routes); route-level code splitting. |
| `client/src/components/ui/index.js` | Export the new Dialog, ConfirmDialog, Table and Pagination components. |
| `client/src/config/navigation.js` | Sidebar entries for the new pages, including the admin role. |
| `client/src/layouts/AppShell.jsx` | Header bar on all screen sizes with the notification bell; NotificationsProvider. |
| `client/src/lib/api.js` | getFieldErrors() maps API validation errors to form fields. |
| `client/src/pages/LegacyDashboardPage.jsx` | Height adjusted for the new header bar. |
| `client/src/pages/public/LoginPage.jsx` | Admin option in the account-type selector. |
| `client/src/pages/student/AssignmentsPage.jsx` | Rows link to the new detail page; course code and grade badges. |
| `client/src/pages/teacher/AnalyticsPage.jsx` | Course, graded count and average score columns. |
| `client/src/test/setup.js` | Polyfill <dialog>.showModal()/close() for jsdom. |
| `package.json` | Root scripts: test:server, seed, docs, verify:postman; npm test runs all suites. |
| `server/package-lock.json` | Added the supertest dev dependency. |
| `server/package.json` | Scripts: test, seed, docs, verify:postman; supertest dev dependency. |
| `server/scripts/dev-memory.mjs` | Starts with the full demo dataset instead of two bare accounts. |
| `server/scripts/smoke-test.mjs` | Seeds a course + enrollments (now required for visibility) and adds unenrolled-student checks. |
| `server/server.js` | Starts/stops the deadline-reminder job. |
| `server/src/app.js` | Registers the notification event listeners. |
| `server/src/middleware/auth.js` | Loads the current role and active flag from the database on every request. |
| `server/src/models/Assignment.js` | courseId (optional), maxMarks, allowLateSubmissions, isOverdue virtual, course index. |
| `server/src/models/Submission.js` | Embedded version history and grade, attempt counter, percentage virtual, isLocked(). |
| `server/src/models/User.js` | departmentId, isActive, pre-save password hashing, indexes. |
| `server/src/modules/assignments/assignments.controller.js` | Enrollment-scoped visibility (security fix), GET/PATCH/DELETE, filters and pagination, late policy. |
| `server/src/modules/assignments/assignments.routes.js` | Routes for single-assignment read/update/delete; admin access to teacher views. |
| `server/src/modules/assignments/assignments.schemas.js` | courseId, maxMarks, late policy, update schema, list query schema. |
| `server/src/modules/auth/auth.controller.js` | Disabled accounts cannot sign in (403). |
| `server/src/modules/student/student.controller.js` | Deadline risks and study plan scoped to the student's own assignments. |
| `server/src/modules/student/student.routes.js` | GET /api/student/attendance. |
| `server/src/modules/submissions/submissions.controller.js` | Detail view, grading, resubmission with history, versioned downloads, admin access, events. |
| `server/src/modules/submissions/submissions.routes.js` | Routes for detail, grade and resubmit; download ?attempt query. |
| `server/src/modules/teacher/teacher.controller.js` | Analytics based on course rosters; graded, late and average-score figures. |
| `server/src/routes/api.js` | Mount departments, courses, admin, directory and notifications routers. |

## Added files

### Client: application code

- `client/src/components/ui/Dialog.jsx`
- `client/src/components/ui/Table.jsx`
- `client/src/context/NotificationsProvider.jsx`
- `client/src/context/notifications-context.js`
- `client/src/hooks/useAsyncAction.js`
- `client/src/hooks/useDebouncedValue.js`
- `client/src/pages/admin/AdminCoursesPage.jsx`
- `client/src/pages/admin/AdminOverviewPage.jsx`
- `client/src/pages/admin/AuditLogPage.jsx`
- `client/src/pages/admin/CourseFormDialog.jsx`
- `client/src/pages/admin/DepartmentsPage.jsx`
- `client/src/pages/admin/UserFormDialog.jsx`
- `client/src/pages/admin/UsersPage.jsx`
- `client/src/pages/courses/AttendancePage.jsx`
- `client/src/pages/courses/CourseLayout.jsx`
- `client/src/pages/courses/RosterPage.jsx`
- `client/src/pages/shared/AnnouncementsPage.jsx`
- `client/src/pages/shared/NotificationsPage.jsx`
- `client/src/pages/student/AssignmentDetailPage.jsx`
- `client/src/pages/student/StudentCoursesPage.jsx`
- `client/src/pages/teacher/AssignmentFormDialog.jsx`
- `client/src/pages/teacher/GradingPage.jsx`
- `client/src/pages/teacher/TeacherAssignmentsPage.jsx`
- `client/src/pages/teacher/TeacherCoursesPage.jsx`

### Client: tests

- `client/src/pages/admin/UsersPage.test.jsx`
- `client/src/pages/courses/AttendancePage.test.jsx`
- `client/src/pages/shared/NotificationsPage.test.jsx`
- `client/src/pages/student/AssignmentDetailPage.test.jsx`
- `client/src/pages/teacher/GradingPage.test.jsx`

### Documentation

- `docs/API.md`
- `docs/CHANGES-phase-3.2.md`
- `docs/DATABASE.md`
- `docs/postman/EduTrack.postman_collection.json`
- `docs/postman/EduTrack.postman_environment.json`
- `docs/postman/sample-submission.txt`

### Server: scripts and docs source

- `server/docs/endpoints.mjs`
- `server/scripts/generate-docs.mjs`
- `server/scripts/seed-data.mjs`
- `server/scripts/seed.mjs`
- `server/scripts/verify-postman.mjs`

### Server: application code

- `server/src/events/eventBus.js`
- `server/src/events/notificationListeners.js`
- `server/src/jobs/deadlineReminders.js`
- `server/src/models/AttendanceSession.js`
- `server/src/models/AuditLog.js`
- `server/src/models/Course.js`
- `server/src/models/Department.js`
- `server/src/models/Enrollment.js`
- `server/src/models/Notification.js`
- `server/src/modules/admin/admin.controller.js`
- `server/src/modules/admin/admin.routes.js`
- `server/src/modules/admin/admin.schemas.js`
- `server/src/modules/attendance/attendance.controller.js`
- `server/src/modules/attendance/attendance.routes.js`
- `server/src/modules/courses/courses.controller.js`
- `server/src/modules/courses/courses.routes.js`
- `server/src/modules/courses/courses.schemas.js`
- `server/src/modules/departments/departments.controller.js`
- `server/src/modules/departments/departments.routes.js`
- `server/src/modules/directory/directory.routes.js`
- `server/src/modules/notifications/notifications.controller.js`
- `server/src/modules/notifications/notifications.routes.js`
- `server/src/modules/submissions/submissions.presenter.js`
- `server/src/services/access.service.js`
- `server/src/services/assignmentAccess.service.js`
- `server/src/services/attendance.service.js`
- `server/src/services/audit.service.js`
- `server/src/services/notification.service.js`
- `server/src/utils/object.js`
- `server/src/utils/pagination.js`

### Server: tests

- `server/tests/assignments.test.js`
- `server/tests/attendance.test.js`
- `server/tests/docs.test.js`
- `server/tests/helpers/env.js`
- `server/tests/helpers/harness.js`
- `server/tests/notifications.test.js`
- `server/tests/org.test.js`
- `server/tests/seed.test.js`

## Deleted files

None.
