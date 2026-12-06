import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { ProtectedRoute } from "./ProtectedRoute";
import { renderWithAuth } from "../test/utils";

const guarded = <ProtectedRoute roles={["teacher"]}><p>Teacher area</p></ProtectedRoute>;

describe("ProtectedRoute", () => {
  it("shows a spinner while the session is being checked", () => {
    renderWithAuth(guarded, { path: "/teacher", auth: { status: "checking" } });
    expect(screen.getByRole("status")).toHaveTextContent(/checking your session/i);
    expect(screen.queryByText("Teacher area")).not.toBeInTheDocument();
  });

  it("redirects anonymous users to /login", () => {
    renderWithAuth(guarded, { path: "/teacher" });
    expect(screen.getByTestId("location")).toHaveTextContent("/login");
  });

  it("redirects a user with the wrong role to their own dashboard", () => {
    renderWithAuth(guarded, {
      path: "/teacher",
      auth: { status: "authenticated", user: { role: "student" } }
    });
    expect(screen.getByTestId("location")).toHaveTextContent("/student");
  });

  it("renders children for an allowed role", () => {
    renderWithAuth(guarded, {
      path: "/teacher",
      auth: { status: "authenticated", user: { role: "teacher" } }
    });
    expect(screen.getByText("Teacher area")).toBeInTheDocument();
  });
});
