import { Link } from "react-router-dom";
import { AlarmClock, ArrowRight, Bot, CalendarCheck, GraduationCap, Target, Timer } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { formatRelative } from "../../lib/format";
import {
  Alert, Badge, BarChart, Card, CardBody, CardHeader, EmptyState, PageHeader, ProgressRing, Skeleton, StatCard
} from "../../components/ui";

const RISK_TONE = { High: "danger", Medium: "warning", Low: "neutral" };
const weekday = date => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" });

/** Every widget's data from the existing APIs; one failure does not blank the page. */
async function loadDashboard(signal) {
  const get = url => api.get(url, { signal }).then(response => response.data);
  const [risks, productivity, submissions, attendance, placement] = await Promise.allSettled([
    get("/student/deadline-risks"), get("/student/productivity"), get("/my-submissions"),
    get("/student/attendance"), get("/placement")
  ]);
  const value = result => (result.status === "fulfilled" ? result.value : null);
  return {
    risks: value(risks)?.risks ?? null,
    productivity: value(productivity),
    submissions: value(submissions)?.submissions ?? null,
    attendance: value(attendance),
    placement: value(placement),
    failed: [risks, productivity, submissions, attendance, placement].filter(result => result.status === "rejected").length
  };
}

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const { data, loading } = useFetch(loadDashboard, []);

  const pending = data?.risks?.filter(item => !item.submitted) ?? [];
  const overdue = pending.filter(item => item.hoursLeft < 0);
  const upcoming = pending.filter(item => item.hoursLeft >= 0).slice(0, 5);
  const graded = (data?.submissions ?? []).filter(item => item.grade);
  const average = graded.length ? Math.round(graded.reduce((sum, item) => sum + item.grade.percentage, 0) / graded.length) : null;
  const focusDays = (data?.productivity?.daily ?? []).map(day => ({ label: weekday(day.date), value: day.minutes }));
  const gradeBars = [...graded].reverse().slice(-8).map(item => ({ label: item.title.slice(0, 10), value: Math.round(item.grade.percentage) }));

  const firstName = user.name.replace(/\s*\(.*\)$/, "").split(" ")[0];

  return (
    <>
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Your deadlines, grades, attendance and study progress in one place."
        actions={<Link to="/student/copilot" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-card hover:bg-brand-700"><Bot className="size-4" aria-hidden="true" /> Ask the Copilot</Link>}
      />
      {data?.failed > 0 && <Alert tone="warning" className="mb-6">Some widgets could not be loaded. Refresh the page to try again.</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending assignments" icon={AlarmClock} value={loading ? "–" : pending.length}
          hint={overdue.length ? `${overdue.length} overdue` : "Nothing overdue"} />
        <StatCard label="Average grade" icon={GraduationCap} value={loading ? "–" : average == null ? "No grades" : `${average}%`}
          hint={graded.length ? `${graded.length} graded submission(s)` : undefined} />
        <StatCard label="Attendance" icon={CalendarCheck}
          value={loading ? "–" : data?.attendance?.overall?.percentage == null ? "No data" : `${data.attendance.overall.percentage}%`} />
        <StatCard label="Focus this week" icon={Timer} value={loading ? "–" : `${data?.productivity?.weeklyMinutes ?? 0} min`}
          hint={data?.productivity ? `${data.productivity.weeklySessions} session(s)` : undefined} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Upcoming deadlines" description="Ranked by the deadline risk score"
            actions={<Link to="/student/assignments" className="text-[13px] font-medium text-brand-700 hover:text-brand-800">All assignments →</Link>} />
          {loading ? (
            <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-10 w-full" />)}</div>
          ) : upcoming.length || overdue.length ? (
            <ul className="divide-y divide-line">
              {[...overdue, ...upcoming].slice(0, 6).map(item => (
                <li key={item.assignmentId}>
                  <Link to={`/student/assignments/${item.assignmentId}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-subtle/50">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">{item.title}</p>
                      <p className="text-xs text-fg-subtle">{item.hoursLeft < 0 ? "Overdue" : `Due ${formatRelative(item.dueDate)}`} · {item.reason}</p>
                    </div>
                    <Badge tone={item.hoursLeft < 0 ? "danger" : RISK_TONE[item.level]}>{item.hoursLeft < 0 ? "Overdue" : `${item.level} risk`}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={AlarmClock} title="You're all caught up" description="No pending assignments right now." />
          )}
        </Card>

        <Card>
          <CardHeader title="Placement readiness" description={data?.placement?.report.role ?? "Set your target role"} />
          <CardBody className="flex flex-col items-center gap-4">
            {loading ? <Skeleton className="size-32 rounded-full" /> : (
              <ProgressRing value={data?.placement?.report.readiness ?? 0} label="Placement readiness" caption="ready" />
            )}
            {data?.placement?.report.gaps[0] && (
              <p className="text-center text-[13px] text-fg-muted">
                Biggest gap: <span className="font-medium text-fg">{data.placement.report.gaps[0].category}</span>
              </p>
            )}
            <Link to="/student/placement" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:text-brand-800">
              <Target className="size-4" aria-hidden="true" /> Open tracker <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Focus minutes" description="Last 7 days (from the focus timer)" />
          <CardBody>
            {loading ? <Skeleton className="h-40 w-full" /> : focusDays.some(day => day.value) ? (
              <BarChart data={focusDays} label="Focus minutes per day, last 7 days" unit=" min" />
            ) : (
              <EmptyState icon={Timer} title="No focus sessions yet" description="Start a session on the Focus page." action={<Link to="/student/focus" className="text-[13px] font-medium text-brand-700 hover:text-brand-800">Open Focus →</Link>} className="py-6" />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recent grades" description="Percentage per graded assignment" />
          <CardBody>
            {loading ? <Skeleton className="h-40 w-full" /> : gradeBars.length ? (
              <BarChart data={gradeBars} label="Recent grades in percent" unit="%" max={100} tone="navy" />
            ) : (
              <EmptyState icon={GraduationCap} title="No grades yet" className="py-6" />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Attendance by course" />
          {data?.attendance?.courses?.length ? (
            <ul className="divide-y divide-line">
              {data.attendance.courses.map(row => (
                <li key={row.course.id} className="flex items-center justify-between px-5 py-3 text-[13px]">
                  <span className="font-medium">{row.course.code}</span>
                  <Badge tone={row.percentage == null ? "neutral" : row.percentage < 75 ? "danger" : row.percentage < 85 ? "warning" : "success"}>
                    {row.percentage == null ? "No data" : `${row.percentage}%`}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarCheck} title={loading ? "Loading…" : "No attendance recorded yet"} className="py-6" />
          )}
        </Card>
      </div>
    </>
  );
}
