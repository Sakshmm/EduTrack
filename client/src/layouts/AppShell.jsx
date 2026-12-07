import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Bell, LogOut, Menu, X } from "lucide-react";
import { NotificationsProvider } from "../context/NotificationsProvider";
import { useNotifications } from "../context/notifications-context";
import { useAuth } from "../hooks/useAuth";
import { NAVIGATION } from "../config/navigation";
import { Logo } from "../components/Logo";
import { cn } from "../lib/cn";

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join("") || "?";
}

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const items = NAVIGATION[user.role] || [];

  async function handleLogout() {
    setSigningOut(true);
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo inverted />
      </div>

      <nav aria-label="Main" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
        {items.map(({ section, to, label, icon: Icon, end }) => section ? (
          <p key={section} className="px-3 pt-4 pb-1.5 text-[11px] font-medium tracking-wider text-navy-300 uppercase">
            {section}
          </p>
        ) : (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) => cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
              isActive
                ? "bg-navy-700 text-white"
                : "text-navy-200 hover:bg-navy-800 hover:text-white"
            )}
          >
            {({ isActive }) => (
              <>
                <Icon className={cn("size-[18px]", isActive ? "text-brand-400" : "text-navy-300")} aria-hidden="true" />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-navy-800 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-navy-700 text-xs font-semibold text-white">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-navy-300">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="rounded-md p-1.5 text-navy-300 transition-colors hover:bg-navy-800 hover:text-white disabled:opacity-50"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Fixed navy sidebar on desktop, drawer on mobile, header with the bell. */
function ShellLayout() {
  // The drawer closes itself when a link is clicked (onNavigate below).
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Close the drawer with Escape.
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = event => event.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-navy-900 lg:block">
        <SidebarContent />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-navy-950/50 animate-fade-in" onClick={() => setDrawerOpen(false)} />
          <aside className="relative h-full w-72 max-w-[85vw] bg-navy-900 shadow-raised animate-fade-in">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-3 rounded-md p-1.5 text-navy-300 hover:bg-navy-800 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="-ml-1 rounded-md p-1.5 text-fg-muted hover:bg-subtle lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <Logo className="lg:hidden" />
          <div className="ml-auto">
            <NotificationBell />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function NotificationBell() {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const label = unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications";

  return (
    <Link
      to={`/${user.role}/notifications`}
      className="relative grid size-9 place-items-center rounded-lg text-fg-muted hover:bg-subtle hover:text-fg"
      aria-label={label}
      title={label}
    >
      <Bell className="size-[18px]" aria-hidden="true" />
      {unreadCount > 0 && (
        <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-danger-600 px-1 text-[10px] leading-4 font-semibold text-white tabular-nums">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </Link>
  );
}

/** Authenticated layout with live notification state. */
export function AppShell() {
  return (
    <NotificationsProvider>
      <ShellLayout />
    </NotificationsProvider>
  );
}
