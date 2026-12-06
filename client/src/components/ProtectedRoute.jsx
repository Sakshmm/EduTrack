import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { homePathFor } from "../context/auth-context";
import { PageSpinner } from "./ui";

/**
 * Gate a route by login and role. This is a UX convenience only: the API
 * enforces the same rules on every request, so hiding a page is never the
 * thing that protects its data.
 */
export function ProtectedRoute({ roles, children }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === "checking") return <PageSpinner label="Checking your session" />;

  if (status !== "authenticated") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homePathFor(user.role)} replace />;
  }

  return children;
}
