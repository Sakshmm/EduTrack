import { BookOpen } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader, ProgressBar, Skeleton, StatCard } from "../../components/ui";

const tone = value => (value == null ? "neutral" : value < 75 ? "danger" : value < 85 ? "warning" : "success");

async function load(signal) {
  const [courses, attendance] = await Promise.all([
    api.get("/courses", { signal, params: { limit: 100 } }),
    api.get("/student/attendance", { signal })
  ]);
  const byCourse = new Map(attendance.data.courses.map(row => [String(row.course.id), row]));
  return {
    overall: attendance.data.overall,
    courses: courses.data.courses.map(course => ({ ...course, attendance: byCourse.get(String(course.id)) ?? null }))
  };
}

export default function StudentCoursesPage() {
  const { data, loading, error } = useFetch(load, []);
  const overall = data?.overall;

  return (
    <>
      <PageHeader title="Courses & attendance" description="The courses you are enrolled in and your attendance in each." />
      {error && <Alert tone="danger" className="mb-6">{error}</Alert>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Overall attendance" value={overall ? (overall.percentage == null ? "No data" : `${overall.percentage}%`) : "–"}
          hint="Present and late count as attended; excused sessions are not counted." />
        <StatCard label="Sessions attended" value={overall ? overall.present + overall.late : "–"} />
        <StatCard label="Absences" value={overall ? overall.absent : "–"} />
      </div>

      {overall?.percentage != null && overall.percentage < 75 && (
        <Alert tone="warning" title="Your attendance is below 75%" className="mb-6">
          Speak to your teachers if you are having trouble attending classes.
        </Alert>
      )}

      <Card>
        <CardHeader title="My courses" />
        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1].map(key => <Skeleton key={key} className="h-14 w-full" />)}</div>
        ) : data?.courses.length ? (
          <ul className="divide-y divide-line">
            {data.courses.map(course => {
              const stats = course.attendance;
              return (
                <li key={course.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_16rem] sm:items-center">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-wide text-brand-700">{course.code}</p>
                    <p className="text-sm font-semibold">{course.title}</p>
                    <p className="text-[13px] text-fg-subtle">
                      {[course.teachers?.map(teacher => teacher.name).join(", "), course.semester].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[13px]">
                      <span className="text-fg-subtle">Attendance</span>
                      <Badge tone={tone(stats?.percentage)}>{stats?.percentage == null ? "No sessions yet" : `${stats.percentage}%`}</Badge>
                    </div>
                    <ProgressBar value={stats?.percentage ?? 0} label={`${course.code} attendance`} />
                    {stats && (
                      <p className="mt-1.5 text-xs text-fg-subtle">
                        {stats.present} present · {stats.late} late · {stats.absent} absent · {stats.excused} excused
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={BookOpen} title="You are not enrolled in any course yet" description="Your teacher or administrator enrolls you in courses." />
        )}
      </Card>
    </>
  );
}
