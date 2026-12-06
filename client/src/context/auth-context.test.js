import { describe, expect, it } from "vitest";
import { authReducer, homePathFor, initialAuthState } from "./auth-context";

const user = { id: "1", name: "Sam", role: "student" };

describe("authReducer", () => {
  it("starts in the checking state", () => {
    expect(initialAuthState).toEqual({ status: "checking", user: null });
  });

  it("restores and logs in to authenticated", () => {
    expect(authReducer(initialAuthState, { type: "RESTORED", user })).toEqual({ status: "authenticated", user });
    expect(authReducer({ status: "anonymous", user: null }, { type: "LOGGED_IN", user }).user).toBe(user);
  });

  it("clears the user on logout or failed restore", () => {
    const signedIn = { status: "authenticated", user };
    expect(authReducer(signedIn, { type: "LOGGED_OUT" })).toEqual({ status: "anonymous", user: null });
    expect(authReducer(initialAuthState, { type: "ANONYMOUS" }).status).toBe("anonymous");
  });

  it("rejects unknown actions", () => {
    expect(() => authReducer(initialAuthState, { type: "NOPE" })).toThrow(/Unknown auth action/);
  });
});

describe("homePathFor", () => {
  it("maps each role to its dashboard", () => {
    expect(homePathFor("student")).toBe("/student");
    expect(homePathFor("teacher")).toBe("/teacher");
    expect(homePathFor("admin")).toBe("/admin");
  });
});
