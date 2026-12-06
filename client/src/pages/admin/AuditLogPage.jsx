import { useState } from "react";
import { ScrollText } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { formatDateTime } from "../../lib/format";
import {
  Alert, Badge, Card, CardHeader, EmptyState, PageHeader, Pagination, Select, Skeleton, Table, TBody, Td, Th, THead
} from "../../components/ui";

const PREFIXES = [
  { value: "", label: "All actions" },
  { value: "user.", label: "Accounts" },
  { value: "department.", label: "Departments" },
  { value: "course.", label: "Courses" },
  { value: "enrollment.", label: "Enrollments" },
  { value: "announcement.", label: "Announcements" }
];

function describe(details = {}) {
  return Object.entries(details)
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : value}`)
    .join(" · ");
}

export default function AuditLogPage() {
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error } = useFetch(
    signal => api.get("/admin/audit-logs", { signal, params: { page, limit: 20, action: action || undefined } }).then(response => response.data),
    [page, action]
  );

  return (
    <>
      <PageHeader title="Audit log" description="Every administrative change: who did what, and when. Kept for 365 days." />
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}
      <Card>
        <CardHeader
          title="Entries"
          description={data ? `${data.pagination.total} total` : "Loading…"}
          actions={
            <Select aria-label="Filter by action" value={action} onChange={event => { setAction(event.target.value); setPage(1); }} className="h-9 w-44">
              {PREFIXES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          }
        />
        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-8 w-full" />)}</div>
        ) : data?.logs.length ? (
          <Table minWidth={760}>
            <THead><Th>When</Th><Th>Who</Th><Th>Action</Th><Th>Details</Th></THead>
            <TBody>
              {data.logs.map(entry => (
                <tr key={entry.id}>
                  <Td className="whitespace-nowrap text-fg-muted">{formatDateTime(entry.createdAt)}</Td>
                  <Td className="font-medium">{entry.actorName}</Td>
                  <Td><Badge>{entry.action}</Badge></Td>
                  <Td className="text-xs text-fg-subtle">{describe(entry.details)}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={ScrollText} title="No entries" />
        )}
        <Pagination pagination={data?.pagination} onChange={setPage} />
      </Card>
    </>
  );
}
