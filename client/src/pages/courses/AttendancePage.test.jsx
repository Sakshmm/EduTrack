import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import AttendancePage from "./AttendancePage";
import { api } from "../../lib/api";

vi.mock("../../lib/api", async importOriginal => ({
  ...(await importOriginal()),
  api: { get: vi.fn(), put: vi.fn() }
}));

const course = { id: "c1", code: "CS301" };
const students = [
  { id: "s1", name: "Aarav", email: "a@x.dev", status: null },
  { id: "s2", name: "Diya", email: "d@x.dev", status: "late" }
];

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/c"]}>
      <Routes>
        <Route path="/c" element={<Outlet context={{ course, reloadCourse: () => {} }} />}>
          <Route index element={<AttendancePage />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockImplementation(url => Promise.resolve({
    data: url.endsWith("/summary")
      ? { sessionCount: 3, students: [{ id: "s2", name: "Diya", present: 1, late: 1, absent: 1, excused: 0, percentage: 66.7 }] }
      : { session: { date: "2026-12-01", topic: "Streams", exists: true, students } }
  }));
  api.put.mockResolvedValue({ data: { message: "Attendance saved." } });
});

describe("AttendancePage", () => {
  it("loads the register with saved marks and highlights low attendance", async () => {
    renderPage();
    const diya = await screen.findByRole("radiogroup", { name: "Attendance for Diya" });
    expect(within(diya).getByRole("radio", { name: "Late" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByDisplayValue("Streams")).toBeInTheDocument();
    expect(await screen.findByText("66.7%")).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 marked/)).toBeInTheDocument();
  });

  it("saves only marked students with their chosen status", async () => {
    renderPage();
    const aarav = await screen.findByRole("radiogroup", { name: "Attendance for Aarav" });
    await userEvent.click(within(aarav).getByRole("radio", { name: "Absent" }));
    await userEvent.click(screen.getByRole("button", { name: /save attendance/i }));

    expect(api.put).toHaveBeenCalledWith(expect.stringMatching(/^\/courses\/c1\/attendance\/\d{4}-\d{2}-\d{2}$/), {
      topic: "Streams",
      records: [{ studentId: "s1", status: "absent" }, { studentId: "s2", status: "late" }]
    });
    expect(await screen.findByText(/Attendance for .* saved \(2 students\)/)).toBeInTheDocument();
  });

  it("marks everyone present in one click", async () => {
    renderPage();
    await screen.findByRole("radiogroup", { name: "Attendance for Aarav" });
    await userEvent.click(screen.getByRole("button", { name: /mark all present/i }));
    for (const group of screen.getAllByRole("radiogroup")) {
      expect(within(group).getByRole("radio", { name: "Present" })).toHaveAttribute("aria-checked", "true");
    }
  });
});
