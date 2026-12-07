import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithAuth } from "../test/utils";
import { api } from "../lib/api";
import FocusPage from "./student/FocusPage";
import StudyRoomsPage from "./student/StudyRoomsPage";
import CalendarPage from "./student/CalendarPage";
import LearningAnalyticsPage from "./student/LearningAnalyticsPage";
import TeacherSupportPage from "./teacher/TeacherSupportPage";
import ProfilePage from "./shared/ProfilePage";
import LandingPage from "./public/LandingPage";

vi.mock("../lib/api", async importOriginal => ({
  ...(await importOriginal()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() }
}));

const student = { status: "authenticated", user: { id: "s1", role: "student", name: "Aarav Patel", email: "a@x.dev", preferences: { dailyFocusGoalMinutes: 60 } } };
const teacher = { status: "authenticated", user: { id: "t1", role: "teacher", name: "Priya Sharma", email: "p@x.dev" } };

const analytics = {
  range: "week", period: { from: "2026-12-01", to: "2026-12-07", studyMinutes: 90, activeDays: 3, submissions: 2, averagePercentage: 88 },
  previous: { studyMinutes: 60, activeDays: 2, submissions: 1, averagePercentage: null },
  dailyGoalMinutes: 60, streak: { current: 3, best: 5 },
  studyByDay: [{ date: "2026-12-07", minutes: 30 }], completionTrend: [{ weekOf: "2026-11-30", due: 2, submitted: 2, percentage: 100 }],
  attendanceTrend: [{ weekOf: "2026-11-30", percentage: 80 }], gradesByCourse: [{ code: "CS301", graded: 2, averagePercentage: 88 }],
  missing: 0, recommendations: ["You are on track."]
};

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe("FocusPage", () => {
  it("shows goal and streak, and keeps personal tasks in the original dashboard's storage key", async () => {
    localStorage.setItem("edutrack_student_tasks_v1", JSON.stringify([{ id: "x1", title: "Old task from the classic dashboard", completed: false }]));
    api.get.mockImplementation(url => Promise.resolve({ data: url === "/student/productivity" ? { todayMinutes: 25, weeklyMinutes: 90, weeklySessions: 3 } : analytics }));
    renderWithAuth(<FocusPage />, { path: "/student/focus", auth: student });

    expect(await screen.findByText("25 / 60 min")).toBeInTheDocument();
    expect(await screen.findByText("3 days")).toBeInTheDocument();
    expect(screen.getByText("Old task from the classic dashboard")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("New task"), "Revise streams");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    await userEvent.click(screen.getByRole("button", { name: 'Mark "Revise streams" as done' }));
    const saved = JSON.parse(localStorage.getItem("edutrack_student_tasks_v1"));
    expect(saved.map(task => [task.title, task.completed])).toEqual([["Old task from the classic dashboard", false], ["Revise streams", true]]);

    expect(screen.getByRole("timer")).toHaveTextContent("25:00");
    await userEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });
});

describe("LearningAnalyticsPage", () => {
  it("renders the weekly report with comparison, charts and recommendations", async () => {
    api.get.mockResolvedValue({ data: analytics });
    renderWithAuth(<LearningAnalyticsPage />, { path: "/student/analytics", auth: student });
    expect(await screen.findByText("90 min")).toBeInTheDocument();
    expect(screen.getByText(/50% vs previous \(60 min\)/)).toBeInTheDocument();
    expect(screen.getByText("You are on track.")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Report period"), "month");
    expect(api.get).toHaveBeenLastCalledWith("/student/analytics", expect.objectContaining({ params: { range: "month" } }));
  });
});

describe("CalendarPage", () => {
  it("shows events on their day and details on click", async () => {
    const month = new Date().toISOString().slice(0, 7);
    api.get.mockResolvedValue({ data: { month, days: [{ date: `${month}-15`, focusMinutes: 45, events: [{ type: "deadline", title: "Streams lab", course: "CS301", status: "pending", assignmentId: "a1" }] }] } });
    renderWithAuth(<CalendarPage />, { path: "/student/calendar", auth: student });

    const day = await screen.findByRole("button", { name: `${month}-15: 1 event(s), 45 focus minutes` });
    await userEvent.click(day);
    expect(screen.getByRole("link", { name: "CS301 · Due: Streams lab" })).toHaveAttribute("href", "/student/assignments/a1");
  });
});

describe("StudyRoomsPage", () => {
  it("lists rooms and joins with a code", async () => {
    api.get.mockImplementation(url => Promise.resolve({ data: url === "/study-rooms"
      ? { rooms: [{ id: "r1", name: "Revision crew", description: "", course: "CS301", members: 3, tasks: 2, progress: 50, isOwner: true, updatedAt: new Date().toISOString() }] }
      : { courses: [] } }));
    api.post.mockResolvedValue({ data: { room: { id: "r2" } } });
    renderWithAuth(<StudyRoomsPage />, { path: "/student/rooms", auth: student });

    expect(await screen.findByText("Revision crew")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Join code"), "abcd1234");
    await userEvent.click(screen.getByRole("button", { name: "Join" }));
    expect(api.post).toHaveBeenCalledWith("/study-rooms/join", { code: "ABCD1234" });
    expect(await screen.findByTestId("location")).toHaveTextContent("/student/rooms/r2");
  });
});

describe("TeacherSupportPage", () => {
  it("shows students with risk reasons and sends a message", async () => {
    api.get.mockResolvedValue({ data: {
      courses: [{ id: "c1", code: "CS301" }], summary: { students: 1, high: 1, medium: 0, low: 0 }, method: "Rule-based.",
      students: [{ id: "s9", name: "Kabir Singh", email: "k@x.dev", courses: ["CS301"], expected: 3, missing: 2, averagePercentage: 45,
        attendancePercentage: 60, lastSubmission: null, risk: { level: "High", score: 75, reasons: ["2 overdue assignments not submitted"] } }]
    } });
    api.post.mockResolvedValue({ data: { message: "Message sent." } });
    renderWithAuth(<TeacherSupportPage />, { path: "/teacher/support", auth: teacher });

    expect(await screen.findByText("2 overdue assignments not submitted")).toBeInTheDocument();
    expect(screen.getByText("High · 75")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Message" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Send message" }));
    expect(api.post).toHaveBeenCalledWith("/teacher/support/s9/message", { message: expect.stringContaining("Hi Kabir") });
    expect(await screen.findByText("Message sent.")).toBeInTheDocument();
  });
});

describe("ProfilePage", () => {
  it("saves the profile and blocks mismatched new passwords", async () => {
    const updateUser = vi.fn();
    api.patch.mockResolvedValue({ data: { user: { ...student.user, name: "Aarav P" } } });
    renderWithAuth(<ProfilePage />, { path: "/student/profile", auth: { ...student, updateUser } });

    const name = screen.getByLabelText("Full name");
    await userEvent.clear(name);
    await userEvent.type(name, "Aarav P");
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(api.patch).toHaveBeenCalledWith("/me", { name: "Aarav P", preferences: { dailyFocusGoalMinutes: 60 } });
    expect(updateUser).toHaveBeenCalledWith(expect.objectContaining({ name: "Aarav P" }));

    await userEvent.type(screen.getByLabelText("New password"), "NewPassword1");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "Different1");
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change password" })).toBeDisabled();
  });
});

describe("LandingPage", () => {
  it("shows the product to visitors and sends signed-in users to their dashboard", () => {
    const { unmount } = renderWithAuth(<LandingPage />, { path: "/" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/One workspace/);
    expect(screen.getAllByRole("link", { name: /sign in/i })[0]).toHaveAttribute("href", "/login");
    unmount();
    renderWithAuth(<LandingPage />, { path: "/", auth: teacher });
    expect(screen.getByTestId("location")).toHaveTextContent("/teacher");
  });
});
