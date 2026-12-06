import { Link } from "react-router-dom";
import { BookOpen, ClipboardCheck, ClipboardList, Inbox, Plus, Users } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { formatRelative } from "../../lib/format";
import {
  Alert, Badge, BarChart, Card, CardBody, CardHeader, EmptyState, PageHeader, ProgressBar, Skeleton, StatCard
} from "../../components/ui";

/** All widgets from existing APIs; one failure does not blank the page. */
async function loadDashboard(signal) {
  const get = url => api.get(url, { signal }).then(response => response.data);
  const [analytics, courses] = await Promise.allSettled([get("/teacher/analytics"), get("/courses?limit=100")]);
  return {
    analytics: analytics.status === "fulfilled" ? analytics.value : null,
    courses: courses.status === "fulfilled" ? courses.value.courses : null,
    failed: [analytics, courses].filter(result => result.status === "rejected").length
  };
}

const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export default function TeacherDashboardPage() {
  const { user } = useAuth();
  const { data, loading } = useFetch(loadDashboard, []);
  const overview = data?.analytics?.overview;
  const rows = data?.analytics?.assignments ?? [];

  // Submitted but not yet graded, oldest deadline first.
  const toGrade = rows
    .map(row => ({ ...row, ungraded: row.submissionCount - row.gradedCount }))
    .filter(row => row.ungraded > 0)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  const totalToGrade = toGrade.reduce((sum, row) => sum + row.ungraded, 0);
  const upcoming = rows.filter(row => new Date(row.dueDate) > new Date()).slice(0, 5);
  const chart = rows.slice(-8).map(row => ({ label: row.title.slice(0, 10), value: percent(row.submissionCount, row.audience) }));
  const firstName = user.name.replace(/\s*\(.*\)$/, "").split(" ")[0];

  return (
    <>
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="What needs your attention across your courses."
        actions={
          <Link to="/teacher/assignments" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-card hover:bg-brand-700">
            <Plus className="size-4" aria-hidden="true" /> New assignment
          </Link>
        }
      />
      {data?.failed > 0 && <Alert tone="warning" className="mb-6">Some widgets could not be loaded. Refresh the page to try again.</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Waiting to be graded" icon={ClipboardCheck} value={loading ? "–" : totalToGrade}
          hint={toGrade.length ? `across ${toGrade.length} assignment(s)` : "All caught up"} />
        <StatCard label="Students" icon={Users} value={overview?.totalStudents ?? "–"}
          hint={data?.courses ? `in ${data.courses.length} course(s)` : undefined} />
        <StatCard label="Submissions" icon={Inbox} value={overview?.totalSubmissions ?? "–"}
          hint={overview ? `${overview.pendingSubmissions} still expected` : undefined} />
        <StatCard label="Completion rate" icon={ClipboardList} value={overview ? `${overview.completionRate}%` : "–"} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Grading queue" description="Submitted work without a grade, oldest deadline first"
            actions={<Link to="/teacher/grading" className="text-[13px] font-medium text-brand-700 hover:text-brand-800">Open grading →</Link>} />
          {loading ? (
            <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-10 w-full" />)}</div>
          ) : toGrade.length ? (
            <ul className="divide-y divide-line">
              {toGrade.slice(0, 6).map(row => (
                <li key={row.id}>
                  <Link to={`/teacher/grading?assignment=${row.id}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-subtle/50">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {row.course && <span className="mr-2 text-xs font-semibold text-brand-700">{row.course.code}</span>}
                        {row.title}
                      </p>
                      <p className="text-xs text-fg-subtle">Due {formatRelative(row.dueDate)} · {row.gradedCount}/{row.submissionCount} graded</p>
                    </div>
                    <Badge tone="warning">{row.ungraded} to grade</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ClipboardCheck} title="Nothing waiting to be graded" />
          )}
        </Card>

        <Card>
          <CardHeader title="My courses" actions={<Link to="/teacher/courses" className="text-[13px] font-medium text-brand-700 hover:text-brand-800">All →</Link>} />
          {data?.courses?.length ? (
            <ul className="divide-y divide-line">
              {data.courses.slice(0, 6).map(course => (
                <li key={course.id}>
                  <Link to={`/teacher/courses/${course.id}/attendance`} className="flex items-center justify-between px-5 py-3 text-[13px] hover:bg-subtle/50">
                    <span><span className="font-semibold text-brand-700">{course.code}</span> {course.title}</span>
                    <span className="text-xs text-fg-subtle">{course.studentCount} students</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={BookOpen} title={loading ? "Loading…" : "No courses assigned yet"} className="py-6" />
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Submission completion" description="Share of each course roster that has submitted" />
          <CardBody>
            {loading ? <Skeleton className="h-40 w-full" /> : chart.length ? (
              <BarChart data={chart} label="Submission completion percentage per assignment" unit="%" max={100} />
            ) : (
              <EmptyState icon={ClipboardList} title="No assignments yet" className="py-6" />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Upcoming deadlines" />
          {upcoming.length ? (
            <ul className="space-y-4 px-5 py-4">
              {upcoming.map(row => (
                <li key={row.id}>
                  <div className="mb-1 flex justify-between gap-2 text-[13px]">
                    <span className="truncate font-medium">{row.title}</span>
                    <span className="shrink-0 text-xs text-fg-subtle">{formatRelative(row.dueDate)}</span>
                  </div>
                  <ProgressBar value={percent(row.submissionCount, row.audience)} label={`${row.title} submissions`} />
                  <p className="mt-1 text-xs text-fg-subtle">{row.submissionCount} of {row.audience} submitted</p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ClipboardList} title={loading ? "Loading…" : "No upcoming deadlines"} className="py-6" />
          )}
        </Card>
      </div>
    </>
  );
}
