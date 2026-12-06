import { createContext, useContext } from "react";

export const NotificationsContext = createContext({ unreadCount: 0, refresh: () => {} });

/** { unreadCount, refresh } shared by the header bell and the notifications page. */
export function useNotifications() {
  return useContext(NotificationsContext);
}
