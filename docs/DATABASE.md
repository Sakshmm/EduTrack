# EduTrack database schema

MongoDB with Mongoose models in [`server/src/models`](../server/src/models). Eleven collections.

## Entity–relationship diagram

```mermaid
erDiagram
    DEPARTMENT ||--o{ COURSE : "has"
    DEPARTMENT |o--o{ USER : "belongs to"
    USER }o--o{ COURSE : "teaches (course.teacherIds)"
    USER ||--o{ ENROLLMENT : "student"
    COURSE ||--o{ ENROLLMENT : "roster"
    COURSE |o--o{ ASSIGNMENT : "contains (optional)"
    USER ||--o{ ASSIGNMENT : "created by (teacherId)"
    ASSIGNMENT ||--o{ SUBMISSION : "receives"
    USER ||--o{ SUBMISSION : "submits"
    COURSE ||--o{ ATTENDANCE_SESSION : "one per day"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ AUDIT_LOG : "actor"
    USER ||--o{ FOCUS_SESSION : "records"
    USER ||--o| PLACEMENT_PROFILE : "owns"

    USER {
        ObjectId _id
        string name
        string email UK
        string password "bcrypt, select:false"
        enum role "student|teacher|admin"
        ObjectId departmentId FK "nullable"
        bool isActive
    }
    DEPARTMENT {
        ObjectId _id
        string name UK
        string code UK
        string description
    }
    COURSE {
        ObjectId _id
        string code UK
        string title
        ObjectId departmentId FK
        ObjectId[] teacherIds FK "embedded refs"
        number credits
        string semester
        bool isActive
    }
    ENROLLMENT {
        ObjectId courseId FK
        ObjectId studentId FK
        enum status "active|dropped"
        date enrolledAt
    }
    ASSIGNMENT {
        ObjectId _id
        string title
        date dueDate
        ObjectId teacherId FK
        ObjectId courseId FK "nullable"
        number maxMarks
        bool allowLateSubmissions
    }
    SUBMISSION {
        ObjectId assignmentId FK
        ObjectId studentId FK
        enum status "Submitted|Late|Reviewed"
        string fileName
        string filePath "server-only"
        string extractedText "server-only"
        number attempt
        object[] history "embedded versions"
        object grade "embedded: score, maxScore, gradedBy, gradedAt"
        string feedback
    }
    ATTENDANCE_SESSION {
        ObjectId courseId FK
        date date "UTC midnight"
        string topic
        ObjectId takenBy FK
        object[] records "embedded: studentId, status"
    }
    NOTIFICATION {
        ObjectId userId FK
        enum type
        string title
        string link
        date readAt
        string dedupeKey "partial unique"
    }
    AUDIT_LOG {
        ObjectId actorId FK
        string action
        string targetType
        ObjectId targetId
        object details
    }
    PLACEMENT_PROFILE {
        ObjectId studentId FK "unique"
        string targetRole
        object weeklyGoal
        object[] skills "embedded"
        object[] practice "embedded, capped 500"
    }
    FOCUS_SESSION {
        ObjectId studentId FK
        number duration "minutes"
        date completedAt
    }
```

## Collections

| Collection | Purpose | Indexes |
|---|---|---|
| `users` | Accounts for every role. `password` is hashed by a `pre('save')` hook and excluded from queries by default. | `email` unique · `{role, name}` · `departmentId` |
| `departments` | Academic departments. | `name` unique · `code` unique |
| `courses` | Courses with their teachers. Static `Course.isTaughtBy()`. | `code` unique · `teacherIds` · `{departmentId, code}` |
| `enrollments` | Student ↔ course membership. Dropping keeps the row (`status: dropped`). | `{courseId, studentId}` unique · `{studentId, status}` |
| `assignments` | Work set by a teacher, optionally for a course. `isOverdue` virtual. | `{teacherId, dueDate}` · `{courseId, dueDate}` · `dueDate` |
| `submissions` | One per student per assignment, with embedded version history and grade. `percentage` virtual, `isLocked()` method. | `{assignmentId, studentId}` unique · `{studentId, submittedAt}` |
| `attendancesessions` | One class meeting per course per day with every student's mark. | `{courseId, date}` unique · `records.studentId` (multikey) |
| `notifications` | In-app inbox. | `{userId, readAt, createdAt}` · `dedupeKey` unique (partial) · TTL 90 days |
| `auditlogs` | Administrative changes. | `createdAt` · `{targetType, targetId, createdAt}` · TTL 365 days |
| `focussessions` | Completed focus-timer sessions. | `{studentId, completedAt}` |
| `placementprofiles` | One per student: embedded self-assessed skills and a practice log capped at 500 entries (`$push` + `$slice`), target role, weekly goal. | `studentId` unique |

## Referencing versus embedding

The rule used throughout: **embed what is small, bounded and always read with its parent; reference what grows without limit or is queried on its own.**

| Relationship | Choice | Why |
|---|---|---|
| Course → teachers | Embedded array of references (`teacherIds`) | A handful per course, always shown with the course, and indexed for "courses I teach". |
| Course → students | Separate `enrollments` collection | Unbounded; queried from both sides (roster, and "my courses"); has its own state (active/dropped, date). |
| Submission → versions | Embedded `history` | At most 5 attempts, never read without the submission, and must change atomically with it. |
| Submission → grade | Embedded sub-document | Exactly one, always read with the submission. |
| Attendance session → marks | Embedded `records` | Bounded by the roster; a day's register is written and read as one unit. |
| User → notifications | Separate collection | Unbounded and paged through. Embedding would grow the user document forever. |
| Assignment → course | Reference, nullable | Assignments outlive roster changes. `null` keeps pre-course data valid (see below). |

## Visibility rules

Implemented once, in [`services/access.service.js`](../server/src/services/access.service.js):

- **Students** see assignments whose `courseId` is one of their **active** enrollments. They also see course-less assignments whose teacher teaches one of their courses. That second case covers data created before courses existed and assignments made from the original teacher dashboard.
- **Teachers** see and manage assignments they created, and rosters of courses whose `teacherIds` contains them.
- **Admins** see everything.
- Anything outside a user's scope returns **404**, not 403, so ids cannot be probed.

## Compatibility with existing data

Every field added in Phase 3.2 has a default, so documents created before it still validate and behave correctly:

- `users.isActive` missing → treated as active (`isActive: { $ne: false }`; `=== false` checks).
- `assignments.courseId` missing → course-less (visibility rule above); `maxMarks` defaults to 100.
- `submissions.attempt` missing → 1; `history` → empty; `filePath` may be an absolute path (old) or a file name (new). Both are resolved by `storage.service.js`.

## Aggregation pipelines in use

- Teacher analytics: `$match → $group` per assignment (counts, graded, late, average percentage), plus roster sizes per course.
- Attendance: `$unwind records → $group` per student (course summary) and per course with `$lookup` (student view).
- Admin overview: users per role with deactivated counts.
- Department list: courses per department.

## Sample data

`npm run seed --prefix server` adds a clearly-labelled demo dataset (`(Demo)` names, `@demo.edutrack` emails) to the database in `server/.env`. It only inserts, and does nothing if demo accounts already exist. `npm run dev:memory` starts with the same data on a throwaway database. See [`server/scripts/seed-data.mjs`](../server/scripts/seed-data.mjs).
