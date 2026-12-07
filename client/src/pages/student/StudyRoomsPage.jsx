import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DoorOpen, Plus, Users } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { formatRelative } from "../../lib/format";
import { Alert, Badge, Button, Card, CardBody, CardHeader, EmptyState, FormField, Input, PageHeader, ProgressBar, Select, Skeleton, Textarea } from "../../components/ui";

export default function StudyRoomsPage() {
  const navigate = useNavigate();
  const { data: rooms, loading, error } = useFetch(signal => api.get("/study-rooms", { signal }).then(response => response.data.rooms), []);
  const { data: courses } = useFetch(signal => api.get("/courses", { signal, params: { limit: 100 } }).then(response => response.data.courses), []);

  const [form, setForm] = useState({ name: "", description: "", courseId: "" });
  const [code, setCode] = useState("");
  const create = useAsyncAction(async () => {
    const { data } = await api.post("/study-rooms", { ...form, courseId: form.courseId || null });
    navigate(`/student/rooms/${data.room.id}`);
  });
  const join = useAsyncAction(async () => {
    const { data } = await api.post("/study-rooms/join", { code });
    navigate(`/student/rooms/${data.room.id}`);
  });

  return (
    <>
      <PageHeader title="Study rooms" description="Study with classmates: discuss topics, share notes and split up tasks." />
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card>
          <CardHeader title="My rooms" />
          {loading && !rooms ? (
            <div className="space-y-3 p-5">{[0, 1].map(key => <Skeleton key={key} className="h-14 w-full" />)}</div>
          ) : rooms?.length ? (
            <ul className="divide-y divide-line">
              {rooms.map(room => (
                <li key={room.id}>
                  <Link to={`/student/rooms/${room.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-subtle/50">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        {room.name}
                        {room.course && <Badge tone="brand">{room.course}</Badge>}
                        {room.isOwner && <Badge>Owner</Badge>}
                      </p>
                      <p className="mt-0.5 truncate text-[13px] text-fg-subtle">{room.description || "No description"} · active {formatRelative(room.updatedAt)}</p>
                    </div>
                    <div className="w-36 shrink-0 text-right text-xs text-fg-subtle">
                      <p className="inline-flex items-center gap-1"><Users className="size-3.5" /> {room.members} member(s)</p>
                      {room.progress != null && <ProgressBar value={room.progress} label={`${room.name} task progress`} className="mt-1.5" />}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Users} title="You are not in any study room yet" description="Create one and share its join code, or join with a code from a classmate." />
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Join a room" />
            <CardBody>
              <form className="flex gap-2" onSubmit={event => { event.preventDefault(); join.run(); }}>
                <Input aria-label="Join code" placeholder="8-character code" value={code} maxLength={8}
                  onChange={event => setCode(event.target.value.toUpperCase())} className="font-mono tracking-widest" />
                <Button type="submit" icon={DoorOpen} loading={join.pending} disabled={code.length !== 8}>Join</Button>
              </form>
              {join.error && <Alert tone="danger" className="mt-3">{join.error}</Alert>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Create a room" />
            <CardBody>
              <form className="space-y-3" onSubmit={event => { event.preventDefault(); create.run(); }}>
                <FormField label="Room name" error={create.fieldErrors.name}>
                  {props => <Input {...props} value={form.name} maxLength={80} onChange={event => setForm({ ...form, name: event.target.value })} required />}
                </FormField>
                <FormField label="Course (optional)" error={create.fieldErrors.courseId}>
                  {props => (
                    <Select {...props} value={form.courseId} onChange={event => setForm({ ...form, courseId: event.target.value })}>
                      <option value="">Not linked to a course</option>
                      {(courses ?? []).map(course => <option key={course.id} value={course.id}>{course.code}: {course.title}</option>)}
                    </Select>
                  )}
                </FormField>
                <FormField label="Description (optional)">
                  {props => <Textarea {...props} value={form.description} maxLength={500} rows={2} onChange={event => setForm({ ...form, description: event.target.value })} />}
                </FormField>
                {create.error && <Alert tone="danger">{create.error}</Alert>}
                <Button type="submit" icon={Plus} loading={create.pending} className="w-full" disabled={form.name.trim().length < 3}>Create room</Button>
              </form>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
