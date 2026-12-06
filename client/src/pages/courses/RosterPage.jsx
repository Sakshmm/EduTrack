import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { UserMinus, UserPlus, Users } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { formatDateTime } from "../../lib/format";
import {
  Alert, Button, Card, CardHeader, ConfirmDialog, Dialog, EmptyState, Input, Skeleton, Table, TBody, Td, Th, THead
} from "../../components/ui";

function EnrollDialog({ course, enrolledIds, open, onClose, onEnrolled }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState([]);
  const search = useDebouncedValue(query);

  const { data: people, loading } = useFetch(
    signal => open
      ? api.get("/directory/students", { signal, params: { q: search } }).then(response => response.data.people)
      : Promise.resolve([]),
    [search, open]
  );

  const enroll = useAsyncAction(async () => {
    const { data } = await api.post(`/courses/${course.id}/enrollments`, { studentIds: selected });
    setSelected([]);
    setQuery("");
    onEnrolled(data.message);
  });

  const candidates = (people ?? []).filter(person => !enrolledIds.has(String(person.id)));
  const toggle = id => setSelected(list => (list.includes(id) ? list.filter(item => item !== id) : [...list, id]));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Enroll students in ${course.code}`}
      description="Search by name or email. Students are notified when they are enrolled."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={enroll.run} loading={enroll.pending} disabled={!selected.length}>
            Enroll {selected.length || ""} student{selected.length === 1 ? "" : "s"}
          </Button>
        </>
      }
    >
      <Input type="search" aria-label="Search students" placeholder="Search students" value={query} onChange={event => setQuery(event.target.value)} />
      {enroll.error && <Alert tone="danger" className="mt-3">{enroll.error}</Alert>}
      <ul className="mt-3 max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line">
        {loading && !people ? (
          <li className="p-3"><Skeleton className="h-8 w-full" /></li>
        ) : candidates.length ? candidates.map(person => (
          <li key={person.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-subtle">
              <input
                type="checkbox"
                checked={selected.includes(String(person.id))}
                onChange={() => toggle(String(person.id))}
                className="size-4 accent-brand-600"
              />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">{person.name}</span>
                <span className="block truncate text-xs text-fg-subtle">{person.email}</span>
              </span>
            </label>
          </li>
        )) : (
          <li className="px-3 py-6 text-center text-[13px] text-fg-subtle">No students found who are not already enrolled.</li>
        )}
      </ul>
    </Dialog>
  );
}

export default function RosterPage() {
  const { course, reloadCourse } = useOutletContext();
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [dropping, setDropping] = useState(null);
  const [notice, setNotice] = useState("");

  const { data: students, loading, error, reload } = useFetch(
    signal => api.get(`/courses/${course.id}/students`, { signal }).then(response => response.data.students),
    [course.id]
  );

  const drop = useAsyncAction(async student => {
    await api.delete(`/courses/${course.id}/enrollments/${student.id}`);
    setDropping(null);
    setNotice(`${student.name} was removed from ${course.code}.`);
    reload();
    reloadCourse();
  });

  const enrolledIds = new Set((students ?? []).map(student => String(student.id)));

  return (
    <>
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <Card>
        <CardHeader
          title="Enrolled students"
          description={students ? `${students.length} active` : "Loading…"}
          actions={<Button icon={UserPlus} onClick={() => { setNotice(""); setEnrollOpen(true); }}>Enroll students</Button>}
        />
        {loading && !students ? (
          <div className="space-y-3 p-5">{[0, 1].map(key => <Skeleton key={key} className="h-10 w-full" />)}</div>
        ) : students?.length ? (
          <Table minWidth={520}>
            <THead><Th>Name</Th><Th>Email</Th><Th>Enrolled</Th><Th className="text-right">Actions</Th></THead>
            <TBody>
              {students.map(student => (
                <tr key={student.id}>
                  <Td className="font-medium">{student.name}</Td>
                  <Td className="text-fg-muted">{student.email}</Td>
                  <Td className="text-fg-muted">{formatDateTime(student.enrolledAt)}</Td>
                  <Td className="text-right">
                    <Button variant="ghost" size="sm" icon={UserMinus} onClick={() => { drop.reset(); setDropping(student); }}>
                      Remove
                    </Button>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={Users} title="No students yet" description="Enroll students to give them access to this course's assignments." />
        )}
      </Card>

      <EnrollDialog
        course={course}
        enrolledIds={enrolledIds}
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        onEnrolled={message => { setEnrollOpen(false); setNotice(message); reload(); reloadCourse(); }}
      />

      <ConfirmDialog
        open={Boolean(dropping)}
        onClose={() => setDropping(null)}
        onConfirm={() => drop.run(dropping)}
        pending={drop.pending}
        error={drop.error}
        title="Remove student from course?"
        message={dropping ? `${dropping.name} will lose access to ${course.code} assignments. Their submissions and attendance are kept.` : ""}
        confirmLabel="Remove"
      />
    </>
  );
}
