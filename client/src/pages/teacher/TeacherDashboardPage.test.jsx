import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import TeacherDashboardPage from "./TeacherDashboardPage";
import { renderWithAuth } from "../../test/utils";
import { api } from "../../lib/api";

vi.mock("../../lib/api", async importOriginal => ({
  ...(await importOriginal()),
  api: { get: vi.fn() }
}));

const soon = new Date(Date.now() + 48 * 3_600_000).toISOString();

describe("TeacherDashboardPage", () => {
  it("shows the grading queue, KPIs and courses from real API data", async () => {
    api.get.mockImplementation(url => Promise.resolve({
      data: url === "/teacher/analytics"
        ? {
          overview: { totalAssignments: 2, totalStudents: 3, totalSubmissions: 4, pendingSubmissions: 2, completionRate: 67 },
          assignments: [
            { id: "a1", title: "Event loop essay", dueDate: soon, course: { code: "CS301" }, audience: 3, submissionCount: 3, gradedCount: 1 },
            { id: "a2", title: "Streams lab", dueDate: soon, course: null, audience: 3, submissionCount: 1, gradedCount: 1 }
          ]
        }
        : { courses: [{ id: "c1", code: "CS301", title: "Node.js", studentCount: 3 }] }
    }));
    renderWithAuth(<TeacherDashboardPage />, { path: "/teacher", auth: { status: "authenticated", user: { role: "teacher", name: "Priya Sharma (Demo)" } } });

    expect(await screen.findByText("Welcome back, Priya")).toBeInTheDocument();
    expect(await screen.findByText("2 to grade")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Event loop essay/ })).toHaveAttribute("href", "/teacher/grading?assignment=a1");
    expect(screen.getByText("67%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /CS301 Node.js/ })).toHaveAttribute("href", "/teacher/courses/c1/attendance");
  });
});
