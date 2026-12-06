import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "./LoginPage";
import { renderWithAuth } from "../../test/utils";

function renderLogin(auth) {
  return renderWithAuth(<LoginPage />, { path: "/login", auth });
}

describe("LoginPage", () => {
  it("validates the form before calling the API", async () => {
    const login = vi.fn();
    renderLogin({ login });

    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute("aria-invalid", "true");
    expect(login).not.toHaveBeenCalled();
  });

  it("sends the selected role and redirects to that role's dashboard", async () => {
    const login = vi.fn().mockResolvedValue({ role: "teacher" });
    renderLogin({ login });

    await userEvent.click(screen.getByLabelText("Teacher"));
    await userEvent.type(screen.getByLabelText(/email address/i), "tara@school.dev");
    await userEvent.type(screen.getByLabelText("Password"), "Password123!");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(login).toHaveBeenCalledWith({ email: "tara@school.dev", password: "Password123!", role: "teacher" });
    expect(await screen.findByTestId("location")).toHaveTextContent("/teacher");
  });

  it("shows the server's error message on failure", async () => {
    const login = vi.fn().mockRejectedValue({ response: { data: { message: "Invalid email or password." } } });
    renderLogin({ login });

    await userEvent.type(screen.getByLabelText(/email address/i), "sam@school.dev");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(screen.getByRole("button", { name: /sign in/i })).toBeEnabled();
  });

  it("toggles password visibility", async () => {
    renderLogin();
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: /show password/i }));
    expect(password).toHaveAttribute("type", "text");
  });

  it("sends an already signed-in user to their dashboard", () => {
    renderLogin({ status: "authenticated", user: { role: "student" } });
    expect(screen.getByTestId("location")).toHaveTextContent("/student");
  });
});
