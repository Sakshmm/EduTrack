import { useState } from "react";
import { HeartHandshake, MessageSquare } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { formatRelative } from "../../lib/format";
import {
  Alert, Badge, Button, Card, CardHeader, Dialog, EmptyState, PageHeader, Select, Skeleton, StatCard, Table, TBody, Td, Textarea, Th, THead
} from "../../components/ui";

const TONE = { High: "danger", Medium: "warning", Low: "success" };

function MessageDialog({ student, onClose }) {
  const [message, setMessage] = useState(`Hi ${student.name.split(" ")[0]}, I noticed you may be falling behind. Can we find a time to talk this week?`);
  const [sent, setSent] = useState("");
  const send = useAsyncAction(async () => setSent((await api.post(`/teacher/support/${student.id}/message`, { message })).data.message));

  return (
    <Dialog open onClose={onClose} title={`Message ${student.name}`} description="Sent privately as an in-app notification."
      footer={sent
        ? <Button onClick={onClose}>Done</Button>
        : <><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={MessageSquare} loading={send.pending} onClick={send.run} disabled={message.trim().length < 5}>Send message</Button></>}
    >
      {sent ? <Alert tone="success">{sent}</Alert> : (
        <>
          <Textarea aria-label="Message" rows={5} value={message} maxLength={1000} onChange={event => setMessage(event.target.value)} />
          {send.error && <Alert tone="danger" className="mt-3">{send.error}</Alert>}
        </>
      )}
    </Dialog>
  );
}

export default function TeacherSupportPage() {
  const [courseId, setCourseId] = useState("");
  const [level, setLevel] = useState("all");
  const [messaging, setMessaging] = useState(null);
  const { data, loading, error } = useFetch(
    signal => api.get("/teacher/support", { signal, params: { courseId: courseId || undefined } }).then(response => response.data),
    [courseId]
  );

  const rows = (data?.students ?? []).filter(row => level === "all" || row.risk.level === level);

  return (
    <>
      <PageHeader title="Student support" description="Students who may need academic support, with the reasons." />
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <StatCard label="Students" value={data?.summary.students ?? "–"} />
        <StatCard label="High risk" value={data?.summary.high ?? "–"} />
        <StatCard label="Medium risk" value={data?.summary.medium ?? "–"} />
        <StatCard label="On track" value={data?.summary.low ?? "–"} />
      </div>

      <Card>
        <CardHeader
          title="Students"
          description={data?.method}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select aria-label="Course" value={courseId} onChange={event => setCourseId(event.target.value)} className="h-9 sm:w-44">
                <option value="">All my courses</option>
                {(data?.courses ?? []).map(course => <option key={course.id} value={course.id}>{course.code}</option>)}
              </Select>
              <Select aria-label="Risk level" value={level} onChange={event => setLevel(event.target.value)} className="h-9 sm:w-36">
                <option value="all">Any risk</option><option value="High">High</option><option value="Medium">Medium</option><option value="Low">Low</option>
              </Select>
            </div>
          }
        />
        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-12 w-full" />)}</div>
        ) : rows.length ? (
          <Table minWidth={900}>
            <THead>
              <Th>Student</Th><Th>Risk</Th><Th className="text-right">Missing</Th><Th className="text-right">Avg. grade</Th>
              <Th className="text-right">Attendance</Th><Th>Last submission</Th><Th className="text-right">Action</Th>
            </THead>
            <TBody>
              {rows.map(row => (
                <tr key={row.id} className="align-top">
                  <Td>
                    <p className="font-medium">{row.name}</p>
                    <p className="text-xs text-fg-subtle">{row.email} · {row.courses.join(", ")}</p>
                  </Td>
                  <Td className="max-w-xs">
                    <Badge tone={TONE[row.risk.level]}>{row.risk.level} · {row.risk.score}</Badge>
                    {row.risk.reasons.length > 0 && (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-fg-muted">
                        {row.risk.reasons.map(reason => <li key={reason}>{reason}</li>)}
                      </ul>
                    )}
                  </Td>
                  <Td className="text-right tabular-nums">{row.missing} / {row.expected}</Td>
                  <Td className="text-right tabular-nums">{row.averagePercentage == null ? "—" : `${row.averagePercentage}%`}</Td>
                  <Td className="text-right tabular-nums">{row.attendancePercentage == null ? "—" : `${row.attendancePercentage}%`}</Td>
                  <Td className="text-fg-muted">{row.lastSubmission ? formatRelative(row.lastSubmission) : "Never"}</Td>
                  <Td className="text-right"><Button variant="secondary" size="sm" icon={MessageSquare} onClick={() => setMessaging(row)}>Message</Button></Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={HeartHandshake} title={data?.students.length ? "No students at this risk level" : "No students in your courses yet"} />
        )}
      </Card>

      {messaging && <MessageDialog student={messaging} onClose={() => setMessaging(null)} />}
    </>
  );
}
