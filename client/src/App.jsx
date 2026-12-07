import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PageSpinner } from "./components/ui";
import { AppShell } from "./layouts/AppShell";
import LandingPage from "./pages/public/LandingPage";
import LoginPage from "./pages/public/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";

// Pages are code-split per route: each role only downloads its own screens.
const NotificationsPage = lazy(() => import("./pages/shared/NotificationsPage"));
const AnnouncementsPage = lazy(() => import("./pages/shared/AnnouncementsPage"));
const ProfilePage = lazy(() => import("./pages/shared/ProfilePage"));
const CourseLayout = lazy(() => import("./pages/courses/CourseLayout"));
const RosterPage = lazy(() => import("./pages/courses/RosterPage"));
const AttendancePage = lazy(() => import("./pages/courses/AttendancePage"));

const StudentDashboardPage = lazy(() => import("./pages/student/StudentDashboardPage"));
const AssignmentsPage = lazy(() => import("./pages/student/AssignmentsPage"));
const AssignmentDetailPage = lazy(() => import("./pages/student/AssignmentDetailPage"));
const StudentCoursesPage = lazy(() => import("./pages/student/StudentCoursesPage"));
const CalendarPage = lazy(() => import("./pages/student/CalendarPage"));
const FocusPage = lazy(() => import("./pages/student/FocusPage"));
const LearningAnalyticsPage = lazy(() => import("./pages/student/LearningAnalyticsPage"));
const StudyRoomsPage = lazy(() => import("./pages/student/StudyRoomsPage"));
const StudyRoomPage = lazy(() => import("./pages/student/StudyRoomPage"));
const CopilotPage = lazy(() => import("./pages/student/CopilotPage"));
const PlacementPage = lazy(() => import("./pages/student/PlacementPage"));

const TeacherDashboardPage = lazy(() => import("./pages/teacher/TeacherDashboardPage"));
const TeacherCoursesPage = lazy(() => import("./pages/teacher/TeacherCoursesPage"));
const TeacherAssignmentsPage = lazy(() => import("./pages/teacher/TeacherAssignmentsPage"));
const GradingPage = lazy(() => import("./pages/teacher/GradingPage"));
const TeacherSupportPage = lazy(() => import("./pages/teacher/TeacherSupportPage"));
const AnalyticsPage = lazy(() => import("./pages/teacher/AnalyticsPage"));

const AdminOverviewPage = lazy(() => import("./pages/admin/AdminOverviewPage"));
const UsersPage = lazy(() => import("./pages/admin/UsersPage"));
const DepartmentsPage = lazy(() => import("./pages/admin/DepartmentsPage"));
const AdminCoursesPage = lazy(() => import("./pages/admin/AdminCoursesPage"));
const SystemHealthPage = lazy(() => import("./pages/admin/SystemHealthPage"));
const AuditLogPage = lazy(() => import("./pages/admin/AuditLogPage"));

const shell = roles => <ProtectedRoute roles={roles}><AppShell /></ProtectedRoute>;

/** /:role/courses/:courseId/{students,attendance}: shared by teachers and admins. */
const courseRoutes = (
  <Route path="courses/:courseId" element={<CourseLayout />}>
    <Route index element={<Navigate to="students" replace />} />
    <Route path="students" element={<RosterPage />} />
    <Route path="attendance" element={<AttendancePage />} />
  </Route>
);

/** Pages every signed-in role has. */
const sharedRoutes = (
  <>
    <Route path="notifications" element={<NotificationsPage />} />
    <Route path="profile" element={<ProfilePage />} />
  </>
);

export default function App() {
  return (
    <Suspense fallback={<PageSpinner label="Loading page" />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />

        <Route path="/student" element={shell(["student"])}>
          <Route index element={<StudentDashboardPage />} />
          <Route path="assignments" element={<AssignmentsPage />} />
          <Route path="assignments/:assignmentId" element={<AssignmentDetailPage />} />
          <Route path="courses" element={<StudentCoursesPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="focus" element={<FocusPage />} />
          <Route path="analytics" element={<LearningAnalyticsPage />} />
          <Route path="rooms" element={<StudyRoomsPage />} />
          <Route path="rooms/:roomId" element={<StudyRoomPage />} />
          <Route path="copilot" element={<CopilotPage />} />
          <Route path="placement" element={<PlacementPage />} />
          {/* The original dashboard's tools now live on the Focus page. */}
          <Route path="classic" element={<Navigate to="/student/focus" replace />} />
          {sharedRoutes}
        </Route>

        <Route path="/teacher" element={shell(["teacher"])}>
          <Route index element={<TeacherDashboardPage />} />
          <Route path="courses" element={<TeacherCoursesPage />} />
          {courseRoutes}
          <Route path="assignments" element={<TeacherAssignmentsPage />} />
          <Route path="grading" element={<GradingPage />} />
          <Route path="support" element={<TeacherSupportPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="classic" element={<Navigate to="/teacher" replace />} />
          {sharedRoutes}
        </Route>

        <Route path="/admin" element={shell(["admin"])}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="departments" element={<DepartmentsPage />} />
          <Route path="courses" element={<AdminCoursesPage />} />
          {courseRoutes}
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="system" element={<SystemHealthPage />} />
          <Route path="audit-log" element={<AuditLogPage />} />
          {sharedRoutes}
        </Route>

        {/* Old URL from the first React version. */}
        <Route path="/assignments" element={<Navigate to="/student/assignments" replace />} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
