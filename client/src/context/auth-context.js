import { createContext } from "react";

/**
 * Authentication state machine.
 *
 *   checking ──RESTORED──▶ authenticated ──LOGGED_OUT──▶ anonymous
 *       └────ANONYMOUS───▶ anonymous ──LOGGED_IN──▶ authenticated
 *
 * "checking" only exists on first load, while GET /api/me tells us whether
 * the httpOnly session cookie is still valid.
 */
export const AuthContext = createContext(null);

export const initialAuthState = { status: "checking", user: null };

export function authReducer(state, action) {
  switch (action.type) {
    case "RESTORED":
    case "LOGGED_IN":
      return { status: "authenticated", user: action.user };
    case "ANONYMOUS":
    case "LOGGED_OUT":
      return { status: "anonymous", user: null };
    default:
      throw new Error(`Unknown auth action: ${action.type}`);
  }
}

/** Where each role lands after signing in. */
export function homePathFor(role) {
  return role === "teacher" ? "/teacher" : role === "admin" ? "/admin" : "/student";
}
