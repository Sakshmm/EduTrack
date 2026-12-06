import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AssignmentDetailPage from "./AssignmentDetailPage";
import { renderWithAuth } from "../../test/utils";
import { api } from "../../lib/api";

vi.mock("../../lib/api", async importOriginal => ({
  ...(await importOriginal()),
  api: { get: vi.fn(), post: vi.fn() }
}));

const future = new Date(Date.now() + 48 * 3_600_000).toISOString();
const past = new Date(Date.now() - 48 * 3_600_000).toISOString();

const baseAssignment = {
  id: "a1", title: "Streams lab", description: "Pipe a file", dueDate: future, isOverdue: false,
  maxMarks: 50, allowLateSubmissions: true, course: { id: "c1", code: "CS301", title: "Node" }, teacher: { name: "Priya" },
  mySubmission: null
};

const renderPage = () => renderWithAuth(<AssignmentDetailPage />, {
  path: "/student/assignments/:assignmentId",
  route: "/student/assignments/a1",
  auth: { status: "authenticated", user: { role: "student" } }
});

beforeEach(() => vi.resetAllMocks());

describe("AssignmentDetailPage", () => {
  it("uploads the chosen file with a progress bar and refreshes", async () => {
    api.get.mockResolvedValueOnce({ data: { assignment: baseAssignment } });
    let finishUpload;
    api.post.mockImplementation((url, body, config) => {
      config.onUploadProgress({ loaded: 40, total: 100 });
      return new Promise(resolve => { finishUpload = resolve; });
    });
    renderPage();

    expect(await screen.findByRole("heading", { name: "Streams lab" })).toBeInTheDocument();
    const file = new File(["my answer"], "answer.txt", { type: "text/plain" });
    await userEvent.upload(screen.getByLabelText("Assignment file"), file);
    await userEvent.click(screen.getByRole("button", { name: /submit assignment/i }));

    expect(api.post).toHaveBeenCalledWith("/assignments/a1/upload", expect.any(FormData), expect.objectContaining({ onUploadProgress: expect.any(Function) }));
    expect(api.post.mock.calls[0][1].get("assignmentFile").name).toBe("answer.txt");
    expect(await screen.findByRole("progressbar", { name: "Upload progress" })).toHaveAttribute("aria-valuenow", "40");

    api.get.mockResolvedValueOnce({ data: { assignment: { ...baseAssignment, mySubmission: { id: "s1", status: "Submitted", attempt: 1, history: [], hasFile: true, fileName: "answer.txt", submittedAt: new Date().toISOString() } } } });
    finishUpload({ data: { message: "File uploaded successfully." } });

    expect(await screen.findByText("File uploaded successfully.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /upload new version/i })).toBeInTheDocument());
  });

  it("rejects files over 10 MB before uploading", async () => {
    api.get.mockResolvedValueOnce({ data: { assignment: baseAssignment } });
    renderPage();
    await screen.findByRole("heading", { name: "Streams lab" });

    const big = new File(["x"], "huge.pdf");
    Object.defineProperty(big, "size", { value: 11 * 1024 * 1024 });
    await userEvent.upload(screen.getByLabelText("Assignment file"), big);

    expect(screen.getByRole("alert")).toHaveTextContent(/larger than 10 MB/);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("shows the grade and feedback, and locks reviewed work", async () => {
    api.get.mockResolvedValueOnce({
      data: {
        assignment: {
          ...baseAssignment,
          mySubmission: {
            id: "s1", status: "Reviewed", attempt: 2, fileName: "v2.txt", hasFile: true, submittedAt: past,
            feedback: "Great use of pipeline()", grade: { score: 45, maxScore: 50, percentage: 90 },
            history: [{ attempt: 1, fileName: "v1.txt", submittedAt: past }]
          }
        }
      }
    });
    renderPage();

    expect(await screen.findByText("90%")).toBeInTheDocument();
    expect(screen.getByText("Great use of pipeline()")).toBeInTheDocument();
    expect(screen.getByText(/can no longer be changed/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Assignment file")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("href", "/api/submissions/s1/download?attempt=1");
  });

  it("explains when late work is not accepted", async () => {
    api.get.mockResolvedValueOnce({ data: { assignment: { ...baseAssignment, dueDate: past, isOverdue: true, allowLateSubmissions: false } } });
    renderPage();
    expect(await screen.findByText(/does not accept late submissions/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Assignment file")).not.toBeInTheDocument();
  });

  it("shows the server's message for assignments outside the student's courses", async () => {
    api.get.mockRejectedValueOnce({ response: { status: 404, data: { message: "Assignment not found." } } });
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Assignment not found.");
  });
});
