
import {
  Routes,
  Route,
  Link,
  Navigate
} from "react-router-dom";

import Assignments from "./Assignments";
import Login from "./Login";
import ProtectedRoute from "./ProtectedRoute";

function Dashboard({ page }) {
  return (
    <iframe
      src={`http://localhost:3000/${page}.html`}
      title={`${page} Dashboard`}
      style={{
        width: "100%",
        height: "calc(100vh - 55px)",
        border: "none"
      }}
    />
  );
}

function App() {
  return (
    <>
      <nav style={{
        display: "flex",
        gap: "25px",
        padding: "15px",
        background: "#09141c"
      }}>
        <Link to="/student" style={{ color: "#00e68a" }}>Student</Link>
        <Link to="/teacher" style={{ color: "#00e68a" }}>Teacher</Link>
        <Link to="/login" style={{ color: "#00e68a" }}>Login</Link>
        <Link to="/assignments" style={{ color: "#00e68a" }}>Assignments</Link>
      </nav>

      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<Login />} />

        <Route
          path="/student"
          element={
            <ProtectedRoute role="student">
              <Dashboard page="student" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/teacher"
          element={
            <ProtectedRoute role="teacher">
              <Dashboard page="teacher" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/assignments"
          element={
            <ProtectedRoute role="student">
              <Assignments />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </>
  );
}

export default App;
