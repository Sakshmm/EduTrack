import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { CalendarCheck, Save } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { cn } from "../../lib/cn";
import {
  Alert, Badge, Button, Card, CardHeader, EmptyState, FormField, Input, Skeleton, Table, TBody, Td, Th, THead
} from "../../components/ui";

const STATUSES = [
  { value: "present", label: "Present", active: "bg-success-50 text-success-700 ring-success-700/30" },
  { value: "late", label: "Late", active: "bg-warning-50 text-warning-700 ring-warning-700/30" },
  { value: "absent", label: "Absent", active: "bg-danger-50 text-danger-700 ring-danger-700/30" },
  { value: "excused", label: "Excused", active: "bg-info-50 text-info-700 ring-info-700/30" }
];

/** Today in the user's own timezone, as YYYY-MM-DD. */
function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function percentTone(value) {
  if (value == null) return "neutral";
  if (value < 75) return "danger";
  if (value < 85) return "warning";
  return "success";
}

/** One day's register: the roster with a status choice per student. */
function Register({ course, date, onSaved }) {
  const { data: session, loading, error } = useFetch(
    signal => api.get(`/courses/${course.id}/attendance/${date}`, { signal }).then(response => response.data.session),
    [course.id, date]
  );
  // Local edits on top of what the server returned, keyed by student id.
  const [edits, setEdits] = useState({});
  const [topic, setTopic] = useState(null);
  const [saved, setSaved] = useState("");

  const statusOf = student => edits[student.id] ?? student.status;
  const students = session?.students ?? [];
  const marked = students.filter(student => statusOf(student));

  const save = useAsyncAction(async () => {
    await api.put(`/courses/${course.id}/attendance/${date}`, {
      topic: topic ?? session.topic,
      records: marked.map(student => ({ studentId: student.id, status: statusOf(student) }))
    });
    setSaved(`Attendance for ${date} saved (${marked.length} students).`);
    onSaved();
  });

  const setAll = status => setEdits(Object.fromEntries(students.map(student => [student.id, status])));

  if (loading && !session) return <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-10 w-full" />)}</div>;
  if (error) return <Alert tone="danger" className="m-5">{error}</Alert>;
  if (!students.length) return <EmptyState icon={CalendarCheck} title="No students enrolled" description="Enroll students before taking attendance." />;

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3 border-b border-line px-5 py-4">
        <FormField label="Topic (optional)" className="min-w-56 flex-1">
          {props => <Input {...props} value={topic ?? session.topic} onChange={event => setTopic(event.target.value)} maxLength={200} />}
        </FormField>
        <Button variant="secondary" size="md" onClick={() => setAll("present")}>Mark all present</Button>
      </div>

      <Table minWidth={560}>
        <THead><Th>Student</Th><Th>Status</Th></THead>
        <TBody>
          {students.map(student => (
            <tr key={student.id}>
              <Td>
                <p className="font-medium">{student.name}</p>
                <p className="text-xs text-fg-subtle">{student.email}</p>
              </Td>
              <Td>
                <div role="radiogroup" aria-label={`Attendance for ${student.name}`} className="flex flex-wrap gap-1.5">
                  {STATUSES.map(option => {
                    const checked = statusOf(student) === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        onClick={() => { setSaved(""); setEdits(previous => ({ ...previous, [student.id]: option.value })); }}
                        className={cn(
                          "rounded-md px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-colors",
                          checked ? option.active : "text-fg-subtle ring-line hover:bg-subtle"
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </Td>
            </tr>
          ))}
        </TBody>
      </Table>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
        <p className="text-[13px] text-fg-subtle">
          {marked.length} of {students.length} marked{session.exists ? " · saving replaces this day's register" : ""}
        </p>
        <Button icon={Save} onClick={save.run} loading={save.pending} disabled={!marked.length}>Save attendance</Button>
      </div>
      {save.error && <Alert tone="danger" className="mx-5 mb-4">{save.error}</Alert>}
      {saved && <Alert tone="success" className="mx-5 mb-4">{saved}</Alert>}
    </div>
  );
}

export default function AttendancePage() {
  const { course } = useOutletContext();
  const [date, setDate] = useState(localToday());

  const { data: summary, reload } = useFetch(
    signal => api.get(`/courses/${course.id}/attendance/summary`, { signal }).then(response => response.data),
    [course.id]
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Take attendance"
          description="Choose the class date, mark each student and save."
          actions={
            <Input
              type="date"
              aria-label="Class date"
              value={date}
              max={localToday()}
              onChange={event => event.target.value && setDate(event.target.value)}
              className="h-9 w-44"
            />
          }
        />
        {/* key resets local edits whenever the date changes */}
        <Register key={date} course={course} date={date} onSaved={reload} />
      </Card>

      <Card>
        <CardHeader
          title="Attendance summary"
          description={summary ? `${summary.sessionCount} sessions recorded · lowest attendance first` : "Loading…"}
        />
        {summary?.students.length ? (
          <Table minWidth={560}>
            <THead>
              <Th>Student</Th><Th className="text-right">Present</Th><Th className="text-right">Late</Th>
              <Th className="text-right">Absent</Th><Th className="text-right">Excused</Th><Th className="text-right">Attendance</Th>
            </THead>
            <TBody>
              {summary.students.map(row => (
                <tr key={row.id}>
                  <Td className="font-medium">{row.name}</Td>
                  <Td className="text-right tabular-nums">{row.present}</Td>
                  <Td className="text-right tabular-nums">{row.late}</Td>
                  <Td className="text-right tabular-nums">{row.absent}</Td>
                  <Td className="text-right tabular-nums">{row.excused}</Td>
                  <Td className="text-right">
                    <Badge tone={percentTone(row.percentage)}>{row.percentage == null ? "No data" : `${row.percentage}%`}</Badge>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={CalendarCheck} title="No attendance recorded yet" />
        )}
      </Card>
    </div>
  );
}
