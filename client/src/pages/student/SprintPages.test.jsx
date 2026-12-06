import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CopilotPage from "./CopilotPage";
import PlacementPage from "./PlacementPage";
import StudentDashboardPage from "./StudentDashboardPage";
import { renderWithAuth } from "../../test/utils";
import { api } from "../../lib/api";

vi.mock("../../lib/api", async importOriginal => ({
  ...(await importOriginal()),
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() }
}));

const auth = { status: "authenticated", user: { role: "student", name: "Aarav Patel (Demo)" } };
const render = (page, path) => renderWithAuth(page, { path, auth });

const placement = {
  roles: ["Full-Stack Developer", "Backend Developer"],
  categories: ["DSA", "Web Development"],
  profile: { targetRole: "Full-Stack Developer", weeklyGoal: { problems: 20, minutes: 300 }, skills: [], recentPractice: [] },
  report: {
    role: "Full-Stack Developer", readiness: 40, method: "weighted",
    categories: [{ category: "DSA", level: 2, target: 3 }],
    gaps: [{ category: "DSA", level: 2, target: 3, advice: "Practise arrays." }]
  },
  progress: {
    thisWeek: { problems: 5, minutes: 60, problemGoal: 20, minuteGoal: 300, problemProgress: 25, minuteProgress: 20 },
    weeks: [{ weekOf: "2026-11-30", problems: 5, minutes: 60 }], totalProblems: 5
  }
};

beforeEach(() => vi.resetAllMocks());

describe("CopilotPage", () => {
  it("labels demo mode and scores a quiz", async () => {
    api.get.mockResolvedValue({ data: { mode: "demo", disclaimer: "Demo mode: rule-based answers.", context: { courses: [{ code: "CS301" }], pendingAssignments: 2 } } });
    api.post.mockResolvedValue({
      data: { mode: "demo", answer: { found: true, topic: "Promises", questions: [
        { id: "p-0", question: "What does an async function return?", options: ["undefined", "A Promise"], answer: 1 }
      ] } }
    });
    render(<CopilotPage />, "/student/copilot");

    expect(await screen.findByText(/Demo mode: rule-based answers/)).toBeInTheDocument();
    expect(screen.getByText(/CS301, 2 pending assignment/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Practice quiz" }));
    await userEvent.type(screen.getByLabelText("Quiz topic"), "promises");
    await userEvent.click(screen.getByRole("button", { name: "Start quiz" }));
    expect(api.post).toHaveBeenCalledWith("/copilot/ask", { mode: "quiz", topic: "promises" });

    await userEvent.click(await screen.findByRole("button", { name: "A Promise" }));
    expect(screen.getByText("You scored 1 / 1")).toBeInTheDocument();
  });
});

describe("PlacementPage", () => {
  it("shows readiness and gaps, and adds a skill", async () => {
    api.get.mockResolvedValue({ data: placement });
    api.post.mockResolvedValue({ data: { ...placement, profile: { ...placement.profile, skills: [{ id: "k1", name: "Graphs", category: "DSA", level: 3 }] } } });
    render(<PlacementPage />, "/student/placement");

    expect(await screen.findByRole("img", { name: "Readiness for Full-Stack Developer: 40%" })).toBeInTheDocument();
    expect(screen.getByText("Practise arrays.")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Skill name"), "Graphs");
    await userEvent.selectOptions(screen.getByLabelText("Skill level"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(api.post).toHaveBeenCalledWith("/placement/skills", { name: "Graphs", category: "DSA", level: 3 });
    expect(await screen.findByText("Graphs")).toBeInTheDocument();
  });
});

describe("StudentDashboardPage", () => {
  it("renders the widgets that loaded and warns about the ones that failed", async () => {
    api.get.mockImplementation(url => {
      if (url === "/student/attendance") return Promise.reject(new Error("boom"));
      const data = {
        "/student/deadline-risks": { risks: [{ assignmentId: "a1", title: "Streams lab", submitted: false, hoursLeft: 20, dueDate: new Date(Date.now() + 72e6).toISOString(), level: "High", reason: "Due soon" }] },
        "/student/productivity": { weeklyMinutes: 50, weeklySessions: 2, daily: [{ date: "2026-12-06", minutes: 50 }] },
        "/my-submissions": { submissions: [{ id: "s1", title: "Essay", grade: { percentage: 86 } }] },
        "/placement": placement
      }[url];
      return Promise.resolve({ data });
    });
    render(<StudentDashboardPage />, "/student");

    expect(await screen.findByText("Welcome back, Aarav")).toBeInTheDocument();
    expect(await screen.findByText("Streams lab")).toBeInTheDocument();
    expect(screen.getAllByText("86%").length).toBeGreaterThan(0); // stat card + chart data table
    expect(screen.getAllByText("50 min").length).toBeGreaterThan(0);
    expect(screen.getByText(/Some widgets could not be loaded/)).toBeInTheDocument();
  });
});
