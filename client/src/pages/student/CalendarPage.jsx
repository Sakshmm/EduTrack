import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { cn } from "../../lib/cn";
import { Alert, Badge, Button, Card, CardHeader, PageHeader } from "../../components/ui";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const EVENT_STYLE = {
  deadline: { pending: "bg-warning-50 text-warning-700", submitted: "bg-success-50 text-success-700", missed: "bg-danger-50 text-danger-700" },
  submission: "bg-brand-50 text-brand-700",
  attendance: { present: "bg-success-50 text-success-700", late: "bg-warning-50 text-warning-700", absent: "bg-danger-50 text-danger-700", excused: "bg-info-50 text-info-700" }
};

const currentMonth = () => new Date().toISOString().slice(0, 7);
function shiftMonth(month, delta) {
  const [year, index] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, index - 1 + delta, 1));
  return date.toISOString().slice(0, 7);
}

function label(event) {
  if (event.type === "deadline") return `${event.course ? `${event.course} · ` : ""}Due: ${event.title}`;
  if (event.type === "submission") return `Submitted: ${event.title}`;
  return `${event.title}: ${event.status}`;
}

/** Solid dot colour for the compact (phone) calendar. */
function dotOf(event) {
  if (event.status === "missed" || event.status === "absent") return "bg-danger-500";
  if (event.status === "pending" || event.status === "late" || event.status === "Late") return "bg-warning-500";
  if (event.type === "attendance" && event.status === "excused") return "bg-info-700";
  return "bg-brand-500";
}

function styleOf(event) {
  const style = EVENT_STYLE[event.type];
  return typeof style === "string" ? style : style[event.status] ?? "bg-subtle text-fg-muted";
}

export default function CalendarPage() {
  const [month, setMonth] = useState(currentMonth);
  const [selected, setSelected] = useState(null);
  const { data, error } = useFetch(signal => api.get("/student/calendar", { signal, params: { month } }).then(response => response.data), [month]);

  const byDate = useMemo(() => new Map((data?.days ?? []).map(day => [day.date, day])), [data]);

  // Monday-first grid of the month, padded with blanks.
  const cells = useMemo(() => {
    const [year, index] = month.split("-").map(Number);
    const first = new Date(Date.UTC(year, index - 1, 1));
    const days = new Date(Date.UTC(year, index, 0)).getUTCDate();
    const pad = (first.getUTCDay() + 6) % 7;
    return [...Array(pad).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  }, [month]);

  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const title = new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
  const detail = selected ? byDate.get(selected) : null;

  return (
    <>
      <PageHeader title="Productivity calendar" description="Deadlines, submissions, attendance and focus time, day by day." />
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader
            title={title}
            actions={
              <div className="flex gap-1">
                <Button variant="secondary" size="sm" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft className="size-4" /></Button>
                <Button variant="secondary" size="sm" onClick={() => setMonth(currentMonth())}>Today</Button>
                <Button variant="secondary" size="sm" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight className="size-4" /></Button>
              </div>
            }
          />
          <div className="grid grid-cols-7 border-b border-line text-center text-xs font-medium text-fg-subtle">
            {WEEKDAYS.map(day => <div key={day} className="py-2">{day}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((date, index) => {
              if (!date) return <div key={`pad-${index}`} className="min-h-24 border-r border-b border-line bg-subtle/30" />;
              const day = byDate.get(date);
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelected(date)}
                  aria-label={`${date}: ${day?.events.length ?? 0} event(s), ${day?.focusMinutes ?? 0} focus minutes`}
                  className={cn(
                    "flex min-h-16 min-w-0 flex-col items-start justify-start border-r border-b border-line p-1.5 text-left transition-colors hover:bg-subtle/60 sm:min-h-24",
                    selected === date && "bg-brand-50/60 ring-2 ring-inset ring-brand-400"
                  )}
                >
                  <span className={cn("inline-grid size-6 shrink-0 place-items-center rounded-full text-xs", date === today ? "bg-brand-600 font-semibold text-white" : "text-fg-muted")}>
                    {Number(date.slice(8))}
                  </span>
                  {/* Phones: coloured dots (details in the day panel). Wider screens: labels. */}
                  {day && (day.events.length > 0 || day.focusMinutes > 0) && (
                    <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden" aria-hidden="true">
                      {day.events.slice(0, 4).map((event, i) => <span key={i} className={cn("size-1.5 rounded-full", dotOf(event))} />)}
                      {day.focusMinutes > 0 && <span className="size-1.5 rounded-full bg-navy-600" />}
                    </div>
                  )}
                  <div className="mt-1 hidden w-full min-w-0 space-y-0.5 sm:block">
                    {day?.events.slice(0, 2).map((event, i) => (
                      <p key={i} className={cn("truncate rounded px-1 text-[10px] font-medium", styleOf(event))}>{label(event)}</p>
                    ))}
                    {day?.events.length > 2 && <p className="px-1 text-[10px] text-fg-subtle">+{day.events.length - 2} more</p>}
                    {day?.focusMinutes > 0 && <p className="px-1 text-[10px] text-fg-subtle">⏱ {day.focusMinutes} min</p>}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader title={selected ? new Date(`${selected}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "Select a day"} />
          {selected ? (
            <div className="space-y-3 px-5 py-4 text-[13px]">
              <p className="text-fg-muted">Focus time: <span className="font-medium text-fg">{detail?.focusMinutes ?? 0} min</span></p>
              {detail?.events.length ? (
                <ul className="space-y-2">
                  {detail.events.map((event, i) => (
                    <li key={i} className="flex items-start justify-between gap-2">
                      {event.assignmentId
                        ? <Link to={`/student/assignments/${event.assignmentId}`} className="hover:text-brand-700">{label(event)}</Link>
                        : <span>{label(event)}{event.topic ? ` (${event.topic})` : ""}</span>}
                      <Badge className={styleOf(event)}>{event.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-fg-subtle">Nothing recorded on this day.</p>}
            </div>
          ) : (
            <p className="px-5 py-4 text-[13px] text-fg-subtle">Click a day to see everything that happened.</p>
          )}
        </Card>
      </div>
    </>
  );
}
