import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { NotificationsContext } from "./notifications-context";

const POLL_MS = 60_000;

/**
 * Keeps the unread count fresh: polls every minute while the tab is
 * visible, and refreshes immediately when the user comes back to the tab.
 */
export function NotificationsProvider({ children }) {
  const [unreadCount, setUnreadCount] = useState(0);

  const refresh = useCallback(() => {
    api.get("/notifications/unread-count")
      .then(({ data }) => setUnreadCount(data.unreadCount))
      .catch(() => { /* a missed poll is not worth interrupting the user */ });
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const value = useMemo(() => ({ unreadCount, refresh }), [unreadCount, refresh]);
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}
