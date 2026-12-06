import { Link, NavLink, Outlet, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAuth } from "../../hooks/useAuth";
import { cn } from "../../lib/cn";
import { Alert, Badge, PageHeader, PageSpinner } from "../../components/ui";

const TABS = [
  { to: "students", label: "Students" },
  { to: "attendance", label: "Attendance" }
];

/**
 * /:role/courses/:courseId: header + tabs; child routes (students,
 * attendance) receive the course through the outlet context.
 */
export default function CourseLayout() {
  const { courseId } = useParams();
  const { user } = useAuth();
  const { data: course, loading, error, reload } = useFetch(
    signal => api.get(`/courses/${courseId}`, { signal }).then(response => response.data.course),
    [courseId]
  );

  const back = (
    <Link to={`/${user.role}/courses`} className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-fg-subtle hover:text-fg">
      <ArrowLeft className="size-4" aria-hidden="true" /> All courses
    </Link>
  );

  if (loading && !course) return <PageSpinner label="Loading course" />;
  if (error) return <>{back}<Alert tone="danger" title="Could not load the course">{error}</Alert></>;

  return (
    <>
      {back}
      <PageHeader
        title={`${course.code}: ${course.title}`}
        description={[course.department?.name, course.semester, `${course.studentCount} students`, `${course.assignmentCount} assignments`]
          .filter(Boolean).join(" · ")}
        actions={course.isActive === false && <Badge tone="warning">Inactive</Badge>}
      />

      <nav aria-label="Course sections" className="mb-6 flex gap-1 border-b border-line">
        {TABS.map(tab => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) => cn(
              "-mb-px border-b-2 px-3 py-2 text-[13px] font-medium transition-colors",
              isActive ? "border-brand-600 text-fg" : "border-transparent text-fg-subtle hover:text-fg"
            )}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <Outlet context={{ course, reloadCourse: reload }} />
    </>
  );
}
