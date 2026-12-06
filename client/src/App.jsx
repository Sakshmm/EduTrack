import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import { homePathFor } from "./context/auth-context";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PageSpinner } from "./components/ui";
import { AppShell } from "./layouts/AppShell";
import LoginPage from "./pages/public/LoginPage";
import LegacyDashboardPage from "./pages/LegacyDashboardPage";
import AssignmentsPage from "./pages/student/AssignmentsPage";
import AnalyticsPage from "./pages/teacher/AnalyticsPage";
import NotFoundPage from "./pages/NotFoundPage";

/** "/" sends signed-in users to their dashboard and everyone else to login. */
function HomeRedirect() {
  const { status, user } = useAuth();
  if (status === "checking") return <PageSpinner label="Checking your session" />;
  return <Navigate to={status === "authenticated" ? homePathFor(user.role) : "/login"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/student"
        element={<ProtectedRoute roles={["student"]}><AppShell /></ProtectedRoute>}
      >
        <Route index element={<LegacyDashboardPage page="student" />} />
        <Route path="assignments" element={<AssignmentsPage />} />
      </Route>

      <Route
        path="/teacher"
        element={<ProtectedRoute roles={["teacher"]}><AppShell /></ProtectedRoute>}
      >
        <Route index element={<LegacyDashboardPage page="teacher" />} />
        <Route path="analytics" element={<AnalyticsPage />} />
      </Route>

      {/* Old URL from the first React version. */}
      <Route path="/assignments" element={<Navigate to="/student/assignments" replace />} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
