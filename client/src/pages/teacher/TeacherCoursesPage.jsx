import { Link } from "react-router-dom";
import { BookOpen, ChevronRight, Users } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { Alert, EmptyState, PageHeader, Skeleton } from "../../components/ui";

export default function TeacherCoursesPage() {
  const { data: courses, loading, error } = useFetch(
    signal => api.get("/courses", { signal, params: { limit: 100 } }).then(response => response.data.courses),
    []
  );

  return (
    <>
      <PageHeader title="My courses" description="Manage rosters and take attendance for the courses you teach." />
      {error && <Alert tone="danger" className="mb-6">{error}</Alert>}

      {loading && !courses ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map(key => <Skeleton key={key} className="h-32" />)}</div>
      ) : courses?.length ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {courses.map(course => (
            <li key={course.id}>
              <Link
                to={`${course.id}/students`}
                className="group flex h-full flex-col rounded-xl border border-line bg-surface p-5 shadow-card transition-colors hover:border-brand-300"
              >
                <p className="text-xs font-semibold tracking-wide text-brand-700">{course.code}</p>
                <h2 className="mt-1 text-[15px] font-semibold text-fg">{course.title}</h2>
                <p className="mt-1 text-[13px] text-fg-subtle">{[course.department?.name, course.semester].filter(Boolean).join(" · ")}</p>
                <div className="mt-auto flex items-center justify-between pt-4 text-[13px] text-fg-muted">
                  <span className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden="true" /> {course.studentCount} students</span>
                  <ChevronRight className="size-4 text-fg-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={BookOpen}
          title="You are not assigned to any course yet"
          description="An administrator assigns teachers to courses. Ask them to add you."
        />
      )}
    </>
  );
}
