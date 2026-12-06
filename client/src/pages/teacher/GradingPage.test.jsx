import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GradingPage from "./GradingPage";
import { renderWithAuth } from "../../test/utils";
import { api } from "../../lib/api";

vi.mock("../../lib/api", async importOriginal => ({
  ...(await importOriginal()),
  api: { get: vi.fn(), patch: vi.fn() }
}));

const submission = {
  id: "s1", studentName: "Aarav", studentEmail: "a@x.dev", status: "Submitted", submittedAt: "2026-12-01T10:00:00Z",
  attempt: 2, hasFile: true, fileName: "v2.txt", history: [{ attempt: 1, fileName: "v1.txt" }], feedback: "", grade: null
};

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockImplementation(url => Promise.resolve({
    data: url === "/assignments"
      ? { assignments: [{ id: "a1", title: "Essay", course: { code: "CS301" } }] }
      : { assignment: { id: "a1", title: "Essay", maxMarks: 50, dueDate: "2026-12-05T00:00:00Z" }, submissions: [submission] }
  }));
});

const renderPage = route => renderWithAuth(<GradingPage />, {
  path: "/teacher/grading", route, auth: { status: "authenticated", user: { role: "teacher" } }
});

describe("GradingPage", () => {
  it("asks for an assignment first", async () => {
    renderPage("/teacher/grading");
    expect(await screen.findByText("Choose an assignment")).toBeInTheDocument();
  });

  it("lists every version for download and saves a grade", async () => {
    api.patch.mockResolvedValue({ data: {} });
    renderPage("/teacher/grading?assignment=a1");

    expect(await screen.findByRole("link", { name: /v1: v1.txt/ })).toHaveAttribute("href", "/api/submissions/s1/download?attempt=1");
    expect(screen.getByRole("link", { name: /v2: v2.txt/ })).toHaveAttribute("href", "/api/submissions/s1/download?attempt=2");

    await userEvent.type(screen.getByLabelText("Score for Aarav"), "42");
    await userEvent.type(screen.getByLabelText("Feedback for Aarav"), "Well structured");
    await userEvent.click(screen.getByRole("button", { name: "Save grade" }));

    expect(api.patch).toHaveBeenCalledWith("/submissions/s1/grade", { score: 42, feedback: "Well structured" });
    expect(await screen.findByText(/student has been notified/)).toBeInTheDocument();
  });

  it("shows the server's validation message", async () => {
    api.patch.mockRejectedValue({ response: { data: { message: "Score cannot be more than the maximum of 50." } } });
    renderPage("/teacher/grading?assignment=a1");
    await userEvent.type(await screen.findByLabelText("Score for Aarav"), "5");
    await userEvent.click(screen.getByRole("button", { name: "Save grade" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Score cannot be more than the maximum of 50.");
  });
});
