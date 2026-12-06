import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import NotificationsPage from "./NotificationsPage";
import { NotificationsContext } from "../../context/notifications-context";
import { api } from "../../lib/api";

vi.mock("../../lib/api", async importOriginal => ({
  ...(await importOriginal()),
  api: { get: vi.fn(), patch: vi.fn(), delete: vi.fn() }
}));

const items = [
  { id: "n1", title: "Graded: Essay (86/100)", message: "Nice work", read: false, link: "/student/assignments", createdAt: new Date().toISOString() },
  { id: "n2", title: "You were enrolled in CS301", message: "", read: true, link: "", createdAt: new Date().toISOString() }
];

function renderPage(refresh = vi.fn()) {
  render(
    <NotificationsContext.Provider value={{ unreadCount: 1, refresh }}>
      <MemoryRouter><NotificationsPage /></MemoryRouter>
    </NotificationsContext.Provider>
  );
  return refresh;
}

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockResolvedValue({ data: { notifications: items, unreadCount: 1, pagination: { page: 1, limit: 15, total: 2, totalPages: 1 } } });
  api.patch.mockResolvedValue({ data: {} });
  api.delete.mockResolvedValue({ data: {} });
});

describe("NotificationsPage", () => {
  it("lists notifications with links and unread state", async () => {
    renderPage();
    expect(await screen.findByRole("link", { name: "Graded: Essay (86/100)" })).toHaveAttribute("href", "/student/assignments");
    expect(screen.getByText("1 unread")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Unread")).toHaveLength(1);
  });

  it("marks one as read and refreshes the bell count", async () => {
    const refresh = renderPage();
    await userEvent.click(await screen.findByRole("button", { name: 'Mark "Graded: Essay (86/100)" as read' }));
    expect(api.patch).toHaveBeenCalledWith("/notifications/n1/read");
    expect(refresh).toHaveBeenCalled();
  });

  it("marks all as read and filters to unread", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /mark all as read/i }));
    expect(api.patch).toHaveBeenCalledWith("/notifications/read-all");

    await userEvent.selectOptions(screen.getByLabelText("Show"), "unread");
    await vi.waitFor(() => expect(api.get).toHaveBeenLastCalledWith("/notifications", expect.objectContaining({
      params: expect.objectContaining({ unread: true, page: 1 })
    })));
  });
});
