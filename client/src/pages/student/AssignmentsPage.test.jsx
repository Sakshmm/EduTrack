import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AssignmentsPage from "./AssignmentsPage";
import { renderWithAuth } from "../../test/utils";
import { api } from "../../lib/api";

vi.mock("../../lib/api", async importOriginal => ({
  ...(await importOriginal()),
  api: { get: vi.fn() }
}));

const HOUR = 3_600_000;
const inHours = hours => new Date(Date.now() + hours * HOUR).toISOString();

const assignments = [
  { id: "a1", title: "Event Loop Essay", description: "Phases", dueDate: inHours(200) },
  { id: "a2", title: "Streams Lab", description: "Pipe a file", dueDate: inHours(-5) },
  { id: "a3", title: "Express Router", description: "Routing", dueDate: inHours(10) },
  { id: "a4", title: "Mongoose Models", description: "Schemas", dueDate: inHours(100) }
];

const submissions = [
  { id: "s1", assignmentId: "a4", status: "Reviewed", feedback: "Great schema design", submittedAt: inHours(-2) }
];

beforeEach(() => {
  api.get.mockImplementation(url => Promise.resolve({
    data: url === "/assignments" ? { assignments } : { submissions }
  }));
});

const renderPage = () => renderWithAuth(<AssignmentsPage />, {
  path: "/student/assignments",
  auth: { status: "authenticated", user: { role: "student" } }
});

const row = title => screen.getByRole("heading", { name: title }).closest("li");

describe("AssignmentsPage", () => {
  it("derives a status for each assignment", async () => {
    renderPage();
    await screen.findByText("Event Loop Essay");

    expect(within(row("Event Loop Essay")).getByText("Upcoming")).toBeInTheDocument();
    expect(within(row("Streams Lab")).getByText("Overdue")).toBeInTheDocument();
    expect(within(row("Express Router")).getByText("Due soon")).toBeInTheDocument();
    expect(within(row("Mongoose Models")).getByText("Reviewed")).toBeInTheDocument();
    expect(within(row("Mongoose Models")).getByText("Great schema design")).toBeInTheDocument();
  });

  it("filters by status and searches by text", async () => {
    renderPage();
    await screen.findByText("Event Loop Essay");

    await userEvent.selectOptions(screen.getByLabelText(/filter by status/i), "overdue");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Streams Lab")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText(/filter by status/i), "all");
    await userEvent.type(screen.getByLabelText(/search assignments/i), "router");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Express Router")).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText(/search assignments/i));
    await userEvent.type(screen.getByLabelText(/search assignments/i), "zzz");
    expect(screen.getByText("No assignments match")).toBeInTheDocument();
  });

  it("shows an error when loading fails", async () => {
    api.get.mockRejectedValue({ response: { data: { message: "Please login first." } } });
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Please login first.");
  });
});
