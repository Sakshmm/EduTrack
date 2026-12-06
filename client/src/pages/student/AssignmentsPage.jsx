import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, MessageSquareText, RefreshCw, Search } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { formatDateTime, formatRelative, hoursUntil } from "../../lib/format";
import {
  Alert, Badge, Button, Card, CardHeader, EmptyState, Input, PageHeader, Select, Skeleton, StatCard
} from "../../components/ui";

const FILTERS = [
  { value: "all", label: "All assignments" },
  { value: "todo", label: "To do" },
  { value: "overdue", label: "Overdue" },
  { value: "done", label: "Submitted" }
];

/** Combine an assignment with the student's submission into one display status. */
function describe(assignment, submission) {
  if (submission) {
    if (submission.status === "Reviewed") return { key: "done", label: "Reviewed", tone: "success" };
    if (submission.status === "Late") return { key: "done", label: "Submitted late", tone: "warning" };
    return { key: "done", label: "Submitted", tone: "brand" };
  }
  const hours = hoursUntil(assignment.dueDate);
  if (hours < 0) return { key: "overdue", label: "Overdue", tone: "danger" };
  if (hours <= 48) return { key: "todo", label: "Due soon", tone: "warning" };
  return { key: "todo", label: "Upcoming", tone: "neutral" };
}

async function loadAssignments(signal) {
  const [assignments, submissions] = await Promise.all([
    api.get("/assignments", { signal }),
    api.get("/my-submissions", { signal })
  ]);
  const byAssignment = new Map(submissions.data.submissions.map(item => [String(item.assignmentId), item]));

  return assignments.data.assignments.map(assignment => {
    const submission = byAssignment.get(String(assignment.id));
    return { ...assignment, submission, status: describe(assignment, submission) };
  });
}

function AssignmentRow({ item }) {
  const overdue = item.status.key === "overdue";
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {item.course && <span className="text-xs font-semibold tracking-wide text-brand-700">{item.course.code}</span>}
          <h3 className="text-sm font-semibold text-fg">
            <Link to={`/student/assignments/${item.id}`} className="hover:text-brand-700">{item.title}</Link>
          </h3>
          <Badge tone={item.status.tone}>{item.status.label}</Badge>
          {item.submission?.grade && (
            <Badge tone="success">{item.submission.grade.score}/{item.submission.grade.maxScore}</Badge>
          )}
        </div>
        {item.description && <p className="mt-1 line-clamp-2 text-[13px] text-fg-muted">{item.description}</p>}
        {item.submission?.feedback && (
          <p className="mt-2 flex gap-1.5 text-[13px] text-fg-muted">
            <MessageSquareText className="mt-0.5 size-3.5 shrink-0 text-brand-600" aria-hidden="true" />
            <span><span className="font-medium text-fg">Feedback:</span> {item.submission.feedback}</span>
          </p>
        )}
      </div>
      <div className="shrink-0 text-[13px] sm:text-right">
        <p className="text-fg">{formatDateTime(item.dueDate)}</p>
        <p className={overdue ? "font-medium text-danger-700" : "text-fg-subtle"}>
          {item.submission ? `Submitted ${formatRelative(item.submission.submittedAt)}` : `Due ${formatRelative(item.dueDate)}`}
        </p>
      </div>
    </li>
  );
}

export default function AssignmentsPage() {
  const { data, loading, error, reload } = useFetch(loadAssignments, []);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const items = useMemo(() => data ?? [], [data]);

  const counts = useMemo(() => ({
    todo: items.filter(item => item.status.key === "todo").length,
    overdue: items.filter(item => item.status.key === "overdue").length,
    done: items.filter(item => item.status.key === "done").length
  }), [items]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter(item =>
      (filter === "all" || item.status.key === filter) &&
      (!needle || `${item.title} ${item.description}`.toLowerCase().includes(needle))
    );
  }, [items, query, filter]);

  return (
    <>
      <PageHeader
        title="Assignments"
        description="Assignments from your enrolled courses. Open one to submit or see your grade."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={reload} disabled={loading}>Refresh</Button>}
      />

      {error && <Alert tone="danger" title="Could not load assignments" className="mb-6">{error}</Alert>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="To do" value={loading ? "–" : counts.todo} />
        <StatCard label="Overdue" value={loading ? "–" : counts.overdue} />
        <StatCard label="Submitted" value={loading ? "–" : counts.done} />
      </div>

      <Card>
        <CardHeader
          title="All assignments"
          description={loading ? "Loading…" : `${visible.length} of ${items.length} shown`}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
                <Input
                  type="search"
                  aria-label="Search assignments"
                  placeholder="Search"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  className="h-9 w-full pl-9 sm:w-56"
                />
              </div>
              <Select aria-label="Filter by status" value={filter} onChange={event => setFilter(event.target.value)} className="h-9 sm:w-44">
                {FILTERS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Select>
            </div>
          }
        />

        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map(key => <Skeleton key={key} className="h-14 w-full" />)}
          </div>
        ) : visible.length ? (
          <ul className="divide-y divide-line">
            {visible.map(item => <AssignmentRow key={item.id} item={item} />)}
          </ul>
        ) : (
          <EmptyState
            icon={ClipboardList}
            title={items.length ? "No assignments match" : "No assignments yet"}
            description={items.length
              ? "Try a different search or filter."
              : "When your teachers publish assignments, they will appear here."}
          />
        )}
      </Card>
    </>
  );
}
