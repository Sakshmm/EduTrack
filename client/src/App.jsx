import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import { homePathFor } from "./context/auth-context";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PageSpinner } from "./components/ui";
import { AppShell } from "./layouts/AppShell";
import LoginPage from "./pages/public/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";

// Pages are code-split per route: each role only downloads its own screens.
const LegacyDashboardPage = lazy(() => import("./pages/LegacyDashboardPage"));
const NotificationsPage = lazy(() => import("./pages/shared/NotificationsPage"));
const AnnouncementsPage = lazy(() => import("./pages/shared/AnnouncementsPage"));
const CourseLayout = lazy(() => import("./pages/courses/CourseLayout"));
const RosterPage = lazy(() => import("./pages/courses/RosterPage"));
const AttendancePage = lazy(() => import("./pages/courses/AttendancePage"));

const AssignmentsPage = lazy(() => import("./pages/student/AssignmentsPage"));
const AssignmentDetailPage = lazy(() => import("./pages/student/AssignmentDetailPage"));
const StudentCoursesPage = lazy(() => import("./pages/student/StudentCoursesPage"));
const StudentDashboardPage = lazy(() => import("./pages/student/StudentDashboardPage"));
const CopilotPage = lazy(() => import("./pages/student/CopilotPage"));
const PlacementPage = lazy(() => import("./pages/student/PlacementPage"));

const TeacherCoursesPage = lazy(() => import("./pages/teacher/TeacherCoursesPage"));
const TeacherAssignmentsPage = lazy(() => import("./pages/teacher/TeacherAssignmentsPage"));
const GradingPage = lazy(() => import("./pages/teacher/GradingPage"));
const AnalyticsPage = lazy(() => import("./pages/teacher/AnalyticsPage"));
const TeacherDashboardPage = lazy(() => import("./pages/teacher/TeacherDashboardPage"));

const AdminOverviewPage = lazy(() => import("./pages/admin/AdminOverviewPage"));
const UsersPage = lazy(() => import("./pages/admin/UsersPage"));
const DepartmentsPage = lazy(() => import("./pages/admin/DepartmentsPage"));
const AdminCoursesPage = lazy(() => import("./pages/admin/AdminCoursesPage"));
const AuditLogPage = lazy(() => import("./pages/admin/AuditLogPage"));

/** "/" sends signed-in users to their dashboard and everyone else to login. */
function HomeRedirect() {
  const { status, user } = useAuth();
  if (status === "checking") return <PageSpinner label="Checking your session" />;
  return <Navigate to={status === "authenticated" ? homePathFor(user.role) : "/login"} replace />;
}

const shell = roles => <ProtectedRoute roles={roles}><AppShell /></ProtectedRoute>;

/** /:role/courses/:courseId/{students,attendance}: shared by teachers and admins. */
const courseRoutes = (
  <Route path="courses/:courseId" element={<CourseLayout />}>
    <Route index element={<Navigate to="students" replace />} />
    <Route path="students" element={<RosterPage />} />
    <Route path="attendance" element={<AttendancePage />} />
  </Route>
);

export default function App() {
  return (
    <Suspense fallback={<PageSpinner label="Loading page" />}>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<LoginPage />} />

        <Route path="/student" element={shell(["student"])}>
          <Route index element={<StudentDashboardPage />} />
          <Route path="classic" element={<LegacyDashboardPage page="student" />} />
          <Route path="copilot" element={<CopilotPage />} />
          <Route path="placement" element={<PlacementPage />} />
          <Route path="assignments" element={<AssignmentsPage />} />
          <Route path="assignments/:assignmentId" element={<AssignmentDetailPage />} />
          <Route path="courses" element={<StudentCoursesPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        <Route path="/teacher" element={shell(["teacher"])}>
          <Route index element={<TeacherDashboardPage />} />
          <Route path="classic" element={<LegacyDashboardPage page="teacher" />} />
          <Route path="courses" element={<TeacherCoursesPage />} />
          {courseRoutes}
          <Route path="assignments" element={<TeacherAssignmentsPage />} />
          <Route path="grading" element={<GradingPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        <Route path="/admin" element={shell(["admin"])}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="departments" element={<DepartmentsPage />} />
          <Route path="courses" element={<AdminCoursesPage />} />
          {courseRoutes}
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="audit-log" element={<AuditLogPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        {/* Old URL from the first React version. */}
        <Route path="/assignments" element={<Navigate to="/student/assignments" replace />} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
