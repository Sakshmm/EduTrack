import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { useNotifications } from "../../context/notifications-context";
import { formatRelative } from "../../lib/format";
import { cn } from "../../lib/cn";
import { Alert, Button, Card, CardHeader, EmptyState, PageHeader, Pagination, Select, Skeleton } from "../../components/ui";

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("all");
  const { refresh: refreshCount } = useNotifications();

  const { data, loading, error, reload } = useFetch(
    signal => api.get("/notifications", { signal, params: { page, limit: 15, unread: filter === "unread" || undefined } })
      .then(response => response.data),
    [page, filter]
  );

  const afterChange = () => { reload(); refreshCount(); };
  const markAll = useAsyncAction(() => api.patch("/notifications/read-all").then(afterChange));
  const action = useAsyncAction(async (id, kind) => {
    if (kind === "read") await api.patch(`/notifications/${id}/read`);
    else await api.delete(`/notifications/${id}`);
    afterChange();
  });

  const items = data?.notifications ?? [];

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Assignments, grades, deadlines, attendance and announcements."
        actions={
          <Button variant="secondary" icon={CheckCheck} onClick={markAll.run} loading={markAll.pending} disabled={!data?.unreadCount}>
            Mark all as read
          </Button>
        }
      />

      {(error || action.error || markAll.error) && (
        <Alert tone="danger" className="mb-6">{error || action.error || markAll.error}</Alert>
      )}

      <Card>
        <CardHeader
          title={data ? `${data.unreadCount} unread` : "Inbox"}
          actions={
            <Select aria-label="Show" value={filter} onChange={event => { setFilter(event.target.value); setPage(1); }} className="h-9 w-36">
              <option value="all">All</option>
              <option value="unread">Unread only</option>
            </Select>
          }
        />

        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-12 w-full" />)}</div>
        ) : items.length ? (
          <ul className="divide-y divide-line">
            {items.map(item => (
              <li key={item.id} className={cn("flex items-start gap-3 px-5 py-3.5", !item.read && "bg-brand-50/40")}>
                <span
                  className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.read ? "bg-transparent" : "bg-brand-500")}
                  aria-label={item.read ? undefined : "Unread"}
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[13px]", item.read ? "text-fg-muted" : "font-semibold text-fg")}>
                    {item.link ? <Link to={item.link} className="hover:underline">{item.title}</Link> : item.title}
                  </p>
                  {item.message && <p className="mt-0.5 text-[13px] text-fg-subtle">{item.message}</p>}
                  <p className="mt-1 text-xs text-fg-subtle">{formatRelative(item.createdAt)}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!item.read && (
                    <Button variant="ghost" size="sm" onClick={() => action.run(item.id, "read")} aria-label={`Mark "${item.title}" as read`}>
                      Mark read
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => action.run(item.id, "delete")} aria-label={`Delete "${item.title}"`}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Bell} title={filter === "unread" ? "You're all caught up" : "No notifications yet"} />
        )}

        <Pagination pagination={data?.pagination} onChange={setPage} />
      </Card>
    </>
  );
}
