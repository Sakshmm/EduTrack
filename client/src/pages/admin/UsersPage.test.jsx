import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import UsersPage from "./UsersPage";
import { renderWithAuth } from "../../test/utils";
import { api } from "../../lib/api";

vi.mock("../../lib/api", async importOriginal => ({
  ...(await importOriginal()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() }
}));

const me = { id: "admin1", role: "admin", name: "Ada" };
const users = [
  { id: "admin1", name: "Ada", email: "ada@x.dev", role: "admin", isActive: true, createdAt: "2026-01-01" },
  { id: "u2", name: "Sam", email: "sam@x.dev", role: "student", isActive: false, createdAt: "2026-01-02", department: { _id: "d1", code: "CSE" } }
];

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockImplementation(url => Promise.resolve({
    data: url === "/departments"
      ? { departments: [{ id: "d1", name: "Computer Science", code: "CSE" }] }
      : { users, pagination: { page: 1, limit: 15, total: 2, totalPages: 1 } }
  }));
});

const renderPage = () => renderWithAuth(<UsersPage />, { path: "/admin/users", auth: { status: "authenticated", user: me } });

describe("UsersPage", () => {
  it("lists accounts with role and status", async () => {
    renderPage();
    const row = (await screen.findByText("Sam")).closest("tr");
    expect(within(row).getByText("student")).toBeInTheDocument();
    expect(within(row).getByText("Deactivated")).toBeInTheDocument();
    expect(within(row).getByText("CSE")).toBeInTheDocument();
  });

  it("sends search and filters to the API", async () => {
    renderPage();
    await screen.findByText("Sam");
    await userEvent.selectOptions(screen.getByLabelText("Filter by role"), "teacher");
    await userEvent.type(screen.getByLabelText("Search users"), "pri");

    await vi.waitFor(() => expect(api.get).toHaveBeenLastCalledWith("/admin/users", expect.objectContaining({
      params: expect.objectContaining({ role: "teacher", q: "pri", page: 1 })
    })));
  });

  it("creates an account and shows server field errors", async () => {
    api.post.mockRejectedValueOnce({
      response: { status: 400, data: { message: "Enter a valid email address.", errors: [{ field: "email", message: "Enter a valid email address." }] } }
    });
    renderPage();
    await screen.findByText("Sam");

    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Full name"), "New Person");
    await userEvent.type(within(dialog).getByLabelText("Email"), "new@x.dev");
    await userEvent.selectOptions(within(dialog).getByLabelText("Role"), "teacher");
    await userEvent.type(within(dialog).getByLabelText("Temporary password"), "Welcome123");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create account" }));

    expect(api.post).toHaveBeenCalledWith("/admin/users", expect.objectContaining({
      name: "New Person", email: "new@x.dev", role: "teacher", password: "Welcome123", departmentId: null
    }));
    expect(await within(dialog).findAllByText("Enter a valid email address.")).not.toHaveLength(0);
    expect(within(dialog).getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("does not let an admin change their own role or deactivate themselves", async () => {
    renderPage();
    const myRow = (await screen.findByText("Ada")).closest("tr");
    await userEvent.click(within(myRow).getByRole("button", { name: "Edit" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Role")).toBeDisabled();
    expect(within(dialog).getByRole("checkbox")).toBeDisabled();
  });
});
