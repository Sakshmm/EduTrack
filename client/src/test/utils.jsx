import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthContext } from "../context/auth-context";

/** Prints the current path so tests can assert where a redirect landed. */
export function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname}</p>;
}

/**
 * Render `element` at `path` with a fixed auth state. Every other path
 * renders a LocationProbe, so redirects are observable.
 */
export function renderWithAuth(element, { auth, path = "/", route = path } = {}) {
  const value = { status: "anonymous", user: null, login: async () => {}, logout: async () => {}, ...auth };
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={element} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}
