import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { NotificationsContext } from "./notifications-context";

const POLL_MS = 60_000;

/**
 * Keeps the unread count fresh: instantly via the realtime service when it
 * is running, plus a poll every minute while the tab is visible, and a
 * refresh when the user comes back to the tab.
 */
export function NotificationsProvider({ children }) {
  const [unreadCount, setUnreadCount] = useState(0);

  const refresh = useCallback(() => {
    api.get("/notifications/unread-count")
      .then(({ data }) => setUnreadCount(data.unreadCount))
      .catch(() => { /* a missed poll is not worth interrupting the user */ });
  }, []);

  // Live updates from the realtime microservice (Server-Sent Events). If the
  // service is not running, give up after two failed attempts and rely on
  // polling below.
  useEffect(() => {
    if (typeof EventSource === "undefined") return undefined;
    const source = new EventSource("/realtime/stream");
    let failures = 0;
    source.addEventListener("notification", refresh);
    source.addEventListener("hello", () => { failures = 0; });
    source.onerror = () => {
      failures += 1;
      if (failures >= 2) source.close();
    };
    return () => source.close();
  }, [refresh]);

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
