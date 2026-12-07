import { useCallback, useEffect, useMemo, useReducer } from "react";
import { api } from "../lib/api";
import { AuthContext, authReducer, initialAuthState } from "./auth-context";

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, initialAuthState);

  // Restore the session from the httpOnly cookie on first load.
  useEffect(() => {
    const controller = new AbortController();

    api.get("/me", { signal: controller.signal })
      .then(({ data }) => dispatch({ type: "RESTORED", user: data.user }))
      .catch(error => {
        if (!controller.signal.aborted) dispatch({ type: "ANONYMOUS", error });
      });

    return () => controller.abort();
  }, []);

  const login = useCallback(async ({ email, password, role }) => {
    const { data } = await api.post("/login", { email: email.trim(), password, role });
    dispatch({ type: "LOGGED_IN", user: data.user });
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/logout");
    } finally {
      // Clear local state even if the network call fails.
      dispatch({ type: "LOGGED_OUT" });
    }
  }, []);

  /** Replace the signed-in user after a profile change (no extra request). */
  const updateUser = useCallback(user => dispatch({ type: "RESTORED", user }), []);

  const value = useMemo(() => ({ ...state, login, logout, updateUser }), [state, login, logout, updateUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
