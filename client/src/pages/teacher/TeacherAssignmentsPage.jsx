import { useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { formatDateTime, formatRelative } from "../../lib/format";
import {
  Alert, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Input, PageHeader, Pagination, Select, Skeleton,
  Table, TBody, Td, Th, THead
} from "../../components/ui";
import { AssignmentFormDialog } from "./AssignmentFormDialog";

export default function TeacherAssignmentsPage() {
  const [query, setQuery] = useState("");
  const [courseId, setCourseId] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(undefined); // undefined: closed, null: new, object: edit
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");
  const q = useDebouncedValue(query);

  const { data: courses } = useFetch(
    signal => api.get("/courses", { signal, params: { limit: 100 } }).then(response => response.data.courses),
    []
  );
  const { data, loading, error, reload } = useFetch(
    signal => api.get("/assignments", { signal, params: { page, limit: 10, q: q || undefined, courseId: courseId || undefined, sort: "-dueDate" } })
      .then(response => response.data),
    [page, q, courseId]
  );

  const remove = useAsyncAction(async assignment => {
    await api.delete(`/assignments/${assignment.id}`);
    setDeleting(null);
    setNotice(`"${assignment.title}" was deleted.`);
    reload();
  });

  const assignments = data?.assignments ?? [];

  return (
    <>
      <PageHeader
        title="Assignments"
        description="Create, edit and manage the assignments you publish."
        actions={<Button icon={Plus} onClick={() => { setNotice(""); setEditing(null); }}>New assignment</Button>}
      />
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <Card>
        <CardHeader
          title="Published assignments"
          description={data?.pagination ? `${data.pagination.total} total` : "Loading…"}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input type="search" aria-label="Search assignments" placeholder="Search" value={query}
                onChange={event => { setQuery(event.target.value); setPage(1); }} className="h-9 sm:w-52" />
              <Select aria-label="Filter by course" value={courseId} onChange={event => { setCourseId(event.target.value); setPage(1); }} className="h-9 sm:w-48">
                <option value="">All courses</option>
                {(courses ?? []).map(course => <option key={course.id} value={course.id}>{course.code}</option>)}
              </Select>
            </div>
          }
        />

        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-10 w-full" />)}</div>
        ) : assignments.length ? (
          <Table minWidth={720}>
            <THead>
              <Th>Assignment</Th><Th>Course</Th><Th>Due</Th><Th className="text-right">Marks</Th><Th className="text-right">Actions</Th>
            </THead>
            <TBody>
              {assignments.map(assignment => (
                <tr key={assignment.id}>
                  <Td>
                    <Link to={`/teacher/grading?assignment=${assignment.id}`} className="font-medium text-fg hover:text-brand-700">
                      {assignment.title}
                    </Link>
                    {!assignment.allowLateSubmissions && <Badge className="ml-2">No late work</Badge>}
                  </Td>
                  <Td>{assignment.course ? <Badge tone="brand">{assignment.course.code}</Badge> : <span className="text-fg-subtle">All my students</span>}</Td>
                  <Td>
                    <p>{formatDateTime(assignment.dueDate)}</p>
                    <p className={assignment.isOverdue ? "text-xs text-danger-700" : "text-xs text-fg-subtle"}>{formatRelative(assignment.dueDate)}</p>
                  </Td>
                  <Td className="text-right tabular-nums">{assignment.maxMarks}</Td>
                  <Td className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" icon={Pencil} onClick={() => { setNotice(""); setEditing(assignment); }}>Edit</Button>
                    <Button variant="ghost" size="sm" icon={Trash2} onClick={() => { remove.reset(); setDeleting(assignment); }}>Delete</Button>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={ClipboardList} title={q || courseId ? "No assignments match" : "No assignments yet"}
            action={!q && !courseId && <Button icon={Plus} onClick={() => setEditing(null)}>Create your first assignment</Button>} />
        )}
        <Pagination pagination={data?.pagination} onChange={setPage} />
      </Card>

      {editing !== undefined && (
        <AssignmentFormDialog
          key={editing?.id ?? "new"}
          open
          assignment={editing}
          courses={courses ?? []}
          onClose={() => setEditing(undefined)}
          onSaved={message => { setEditing(undefined); setNotice(message); reload(); }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.run(deleting)}
        pending={remove.pending}
        error={remove.error}
        title="Delete assignment?"
        message={deleting ? `"${deleting.title}" will be permanently deleted. Assignments that already have submissions cannot be deleted.` : ""}
      />
    </>
  );
}
