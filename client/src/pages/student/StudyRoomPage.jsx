import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Circle, Copy, ExternalLink, LogOut, Send, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { formatRelative } from "../../lib/format";
import { cn } from "../../lib/cn";
import { Alert, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, Input, PageHeader, PageSpinner, ProgressBar, Select, Textarea } from "../../components/ui";

const TABS = ["Discussion", "Tasks", "Resources", "Members"];
const POLL_MS = 10_000;

function Discussion({ roomId }) {
  const [body, setBody] = useState("");
  const listRef = useRef(null);
  const { data, reload } = useFetch(signal => api.get(`/study-rooms/${roomId}/messages`, { signal }).then(response => response.data), [roomId]);

  // Simple polling for new messages while the tab is open.
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && reload(), POLL_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const messages = [...(data?.messages ?? [])].reverse(); // oldest at the top
  useEffect(() => { listRef.current?.scrollTo?.({ top: listRef.current.scrollHeight }); }, [messages.length]);

  const send = useAsyncAction(async () => {
    await api.post(`/study-rooms/${roomId}/messages`, { body });
    setBody("");
    reload();
  });

  return (
    <div>
      <div ref={listRef} className="h-96 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
        {messages.length ? messages.map(message => (
          <div key={message.id} className={cn("flex", message.mine && "justify-end")}>
            <div className={cn("max-w-[75%] rounded-xl px-3 py-2 text-[13px]", message.mine ? "bg-brand-600 text-white" : "bg-subtle text-fg")}>
              {!message.mine && <p className="mb-0.5 text-xs font-semibold text-fg-muted">{message.author.name}</p>}
              <p className="whitespace-pre-wrap">{message.body}</p>
              <p className={cn("mt-1 text-[10px]", message.mine ? "text-white/70" : "text-fg-subtle")}>{formatRelative(message.createdAt)}</p>
            </div>
          </div>
        )) : <EmptyState title="No messages yet" description="Start the discussion." className="py-16" />}
      </div>
      <form className="flex gap-2 border-t border-line p-3" onSubmit={event => { event.preventDefault(); if (body.trim()) send.run(); }}>
        <Input aria-label="Message" placeholder="Write a message…" value={body} maxLength={2000} onChange={event => setBody(event.target.value)} />
        <Button type="submit" icon={Send} loading={send.pending} disabled={!body.trim()}>Send</Button>
      </form>
      {send.error && <Alert tone="danger" className="m-3">{send.error}</Alert>}
    </div>
  );
}

function Tasks({ room, onChange }) {
  const [title, setTitle] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const action = useAsyncAction(async (method, url, body) => onChange((await api[method](url, body)).data.room));

  return (
    <CardBody className="space-y-4">
      {room.progress != null && (
        <div>
          <div className="mb-1 flex justify-between text-[13px]"><span>Group progress</span><span className="tabular-nums">{room.progress}%</span></div>
          <ProgressBar value={room.progress} label="Group task progress" />
        </div>
      )}
      <form className="grid gap-2 sm:grid-cols-[1fr_12rem_auto]" onSubmit={async event => {
        event.preventDefault();
        if (await action.run("post", `/study-rooms/${room.id}/tasks`, { title, assigneeId: assigneeId || null })) setTitle("");
      }}>
        <Input aria-label="Task title" placeholder="e.g. Summarise chapter 3" value={title} maxLength={200} onChange={event => setTitle(event.target.value)} />
        <Select aria-label="Assign to" value={assigneeId} onChange={event => setAssigneeId(event.target.value)}>
          <option value="">Unassigned</option>
          {room.members.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
        </Select>
        <Button type="submit" loading={action.pending} disabled={!title.trim()}>Add task</Button>
      </form>
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {room.tasks.length ? (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {room.tasks.map(task => (
            <li key={task.id} className="flex items-center gap-3 px-3 py-2">
              <button type="button" aria-label={task.done ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
                onClick={() => action.run("patch", `/study-rooms/${room.id}/tasks/${task.id}`, { done: !task.done })} className="text-fg-subtle hover:text-brand-600">
                {task.done ? <CheckCircle2 className="size-5 text-brand-600" /> : <Circle className="size-5" />}
              </button>
              <span className={cn("flex-1 text-[13px]", task.done && "text-fg-subtle line-through")}>{task.title}</span>
              {task.assigneeName && <Badge>{task.assigneeName}</Badge>}
              <button type="button" aria-label={`Delete "${task.title}"`} onClick={() => action.run("delete", `/study-rooms/${room.id}/tasks/${task.id}`)}
                className="rounded p-1 text-fg-subtle hover:bg-subtle hover:text-danger-700"><Trash2 className="size-4" /></button>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="No tasks yet" description="Split the work: add tasks and assign them to members." className="py-6" />}
    </CardBody>
  );
}

function Resources({ room, onChange }) {
  const [form, setForm] = useState({ title: "", url: "", note: "" });
  const action = useAsyncAction(async (method, url, body) => onChange((await api[method](url, body)).data.room));

  return (
    <CardBody className="space-y-4">
      <form className="space-y-2" onSubmit={async event => {
        event.preventDefault();
        if (await action.run("post", `/study-rooms/${room.id}/resources`, form)) setForm({ title: "", url: "", note: "" });
      }}>
        <div className="grid gap-2 sm:grid-cols-2">
          <Input aria-label="Resource title" placeholder="Title" value={form.title} maxLength={200} onChange={event => setForm({ ...form, title: event.target.value })} />
          <Input aria-label="Link" placeholder="https://… (optional)" value={form.url} onChange={event => setForm({ ...form, url: event.target.value })} />
        </div>
        <Textarea aria-label="Note" placeholder="Notes (optional)" rows={3} value={form.note} maxLength={5000} onChange={event => setForm({ ...form, note: event.target.value })} />
        <Button type="submit" loading={action.pending} disabled={!form.title.trim() || (!form.url.trim() && !form.note.trim())}>Share</Button>
      </form>
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {room.resources.length ? (
        <ul className="space-y-3">
          {room.resources.map(resource => (
            <li key={resource.id} className="rounded-lg border border-line p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {resource.url
                    ? <a href={resource.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:text-brand-800">{resource.title} <ExternalLink className="size-3.5" /></a>
                    : <p className="text-[13px] font-semibold">{resource.title}</p>}
                  <p className="text-xs text-fg-subtle">Shared by {resource.addedByName} · {formatRelative(resource.createdAt)}</p>
                </div>
                <button type="button" aria-label={`Remove "${resource.title}"`} onClick={() => action.run("delete", `/study-rooms/${room.id}/resources/${resource.id}`)}
                  className="rounded p-1 text-fg-subtle hover:bg-subtle hover:text-danger-700"><Trash2 className="size-4" /></button>
              </div>
              {resource.note && <p className="mt-2 whitespace-pre-wrap text-[13px] text-fg-muted">{resource.note}</p>}
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Nothing shared yet" description="Share links to notes, videos or documentation." className="py-6" />}
    </CardBody>
  );
}

export default function StudyRoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState("Discussion");
  const [updated, setUpdated] = useState(null);
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { data: fetched, loading, error } = useFetch(signal => api.get(`/study-rooms/${roomId}`, { signal }).then(response => response.data.room), [roomId]);
  const room = updated?.id === roomId ? updated : fetched;

  const leave = useAsyncAction(async () => {
    await api.post(`/study-rooms/${roomId}/leave`);
    navigate("/student/rooms", { replace: true });
  });

  const back = <Link to="/student/rooms" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-fg-subtle hover:text-fg"><ArrowLeft className="size-4" /> All rooms</Link>;
  if (loading && !room) return <PageSpinner label="Loading room" />;
  if (error && !room) return <>{back}<Alert tone="danger">{error}</Alert></>;

  return (
    <>
      {back}
      <PageHeader
        title={room.name}
        description={[room.course && `${room.course.code}: ${room.course.title}`, room.description, `${room.members.length} member(s)`].filter(Boolean).join(" · ")}
        actions={
          <>
            <Button variant="secondary" icon={Copy} onClick={async () => {
              await navigator.clipboard?.writeText(room.joinCode);
              setCopied(true);
            }}>{copied ? "Copied" : <>Join code <span className="font-mono tracking-widest">{room.joinCode}</span></>}</Button>
            <Button variant="ghost" icon={LogOut} onClick={() => setLeaving(true)}>Leave</Button>
          </>
        }
      />

      <nav aria-label="Room sections" className="mb-6 flex gap-1 border-b border-line">
        {TABS.map(name => (
          <button key={name} type="button" onClick={() => setTab(name)} aria-current={tab === name ? "page" : undefined}
            className={cn("-mb-px border-b-2 px-3 py-2 text-[13px] font-medium", tab === name ? "border-brand-600 text-fg" : "border-transparent text-fg-subtle hover:text-fg")}>
            {name}{name === "Tasks" && room.tasks.length ? ` (${room.tasks.length})` : ""}
          </button>
        ))}
      </nav>

      <Card>
        {tab === "Discussion" && <Discussion roomId={room.id} />}
        {tab === "Tasks" && <Tasks room={room} onChange={setUpdated} />}
        {tab === "Resources" && <Resources room={room} onChange={setUpdated} />}
        {tab === "Members" && (
          <>
            <CardHeader title="Members" description={`${room.members.length} of ${room.limits.members}`} />
            <ul className="divide-y divide-line">
              {room.members.map(member => (
                <li key={member.id} className="flex items-center justify-between px-5 py-3 text-[13px]">
                  <span className="font-medium">{member.name}</span>
                  <span className="flex items-center gap-2 text-xs text-fg-subtle">joined {formatRelative(member.joinedAt)} {member.role === "owner" && <Badge tone="brand">Owner</Badge>}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={leaving}
        onClose={() => setLeaving(false)}
        onConfirm={leave.run}
        pending={leave.pending}
        error={leave.error}
        title="Leave this study room?"
        message={room.members.length === 1 ? "You are the last member, so the room and its messages will be deleted." : room.isOwner ? "Ownership passes to the longest-standing member." : "You can rejoin later with the join code."}
        confirmLabel="Leave room"
      />
    </>
  );
}
