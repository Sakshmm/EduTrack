import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import {
  Alert, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Input, PageHeader, Pagination, Select, Skeleton,
  Table, TBody, Td, Th, THead
} from "../../components/ui";
import { CourseFormDialog } from "./CourseFormDialog";

export default function AdminCoursesPage() {
  const [query, setQuery] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(undefined);
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");
  const q = useDebouncedValue(query);

  const { data: departments } = useFetch(
    signal => api.get("/departments", { signal }).then(response => response.data.departments),
    []
  );
  const { data, loading, error, reload } = useFetch(
    signal => api.get("/courses", { signal, params: { page, limit: 15, q: q || undefined, departmentId: departmentId || undefined, status } })
      .then(response => response.data),
    [page, q, departmentId, status]
  );

  const remove = useAsyncAction(async course => {
    await api.delete(`/courses/${course.id}`);
    setDeleting(null);
    setNotice(`${course.code} was deleted.`);
    reload();
  });

  const resetPage = setter => event => { setter(event.target.value); setPage(1); };

  return (
    <>
      <PageHeader
        title="Courses"
        description="Create courses, assign teachers and manage enrollments."
        actions={<Button icon={Plus} onClick={() => { setNotice(""); setEditing(null); }} disabled={!departments?.length}>New course</Button>}
      />
      {departments && !departments.length && (
        <Alert tone="info" className="mb-4">Create a department first. Every course belongs to one.</Alert>
      )}
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <Card>
        <CardHeader
          title="All courses"
          description={data ? `${data.pagination.total} matching` : "Loading…"}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input type="search" aria-label="Search courses" placeholder="Code or title" value={query} onChange={resetPage(setQuery)} className="h-9 sm:w-48" />
              <Select aria-label="Filter by department" value={departmentId} onChange={resetPage(setDepartmentId)} className="h-9 sm:w-44">
                <option value="">All departments</option>
                {(departments ?? []).map(department => <option key={department.id} value={department.id}>{department.code}</option>)}
              </Select>
              <Select aria-label="Filter by status" value={status} onChange={resetPage(setStatus)} className="h-9 sm:w-32">
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="all">All</option>
              </Select>
            </div>
          }
        />
        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-10 w-full" />)}</div>
        ) : data?.courses.length ? (
          <Table minWidth={800}>
            <THead><Th>Course</Th><Th>Department</Th><Th>Teachers</Th><Th className="text-right">Students</Th><Th className="text-right">Actions</Th></THead>
            <TBody>
              {data.courses.map(course => (
                <tr key={course.id}>
                  <Td>
                    <Link to={`${course.id}/students`} className="font-medium hover:text-brand-700">
                      <span className="text-brand-700">{course.code}</span> {course.title}
                    </Link>
                    {course.isActive === false && <Badge tone="warning" className="ml-2">Inactive</Badge>}
                  </Td>
                  <Td className="text-fg-muted">{course.department?.code ?? "—"}</Td>
                  <Td className="text-fg-muted">{course.teachers?.map(teacher => teacher.name).join(", ") || "—"}</Td>
                  <Td className="text-right tabular-nums">{course.studentCount}</Td>
                  <Td className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" icon={Pencil} onClick={() => { setNotice(""); setEditing(course); }}>Edit</Button>
                    <Button variant="ghost" size="sm" icon={Trash2} onClick={() => { remove.reset(); setDeleting(course); }}>Delete</Button>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={BookOpen} title="No courses match" />
        )}
        <Pagination pagination={data?.pagination} onChange={setPage} />
      </Card>

      {editing !== undefined && (
        <CourseFormDialog
          key={editing?.id ?? "new"}
          course={editing}
          departments={departments ?? []}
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
        title="Delete course?"
        message={deleting ? `${deleting.code} can only be deleted while it has no students or assignments. Otherwise, edit it and mark it inactive.` : ""}
      />
    </>
  );
}
