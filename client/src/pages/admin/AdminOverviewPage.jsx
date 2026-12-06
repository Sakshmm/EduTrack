import { Link } from "react-router-dom";
import { BookOpen, Building2, ClipboardList, GraduationCap, Inbox, Presentation, ScrollText } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { formatRelative } from "../../lib/format";
import { Alert, Card, CardHeader, EmptyState, PageHeader, Skeleton, StatCard } from "../../components/ui";

const ACTION_LABELS = {
  "user.create": "created an account",
  "user.update": "updated an account",
  "department.create": "created a department",
  "department.update": "updated a department",
  "department.delete": "deleted a department",
  "course.create": "created a course",
  "course.update": "updated a course",
  "course.delete": "deleted a course",
  "enrollment.add": "enrolled students",
  "enrollment.drop": "removed a student from a course",
  "announcement.send": "sent an announcement"
};

export default function AdminOverviewPage() {
  const { data, loading, error } = useFetch(
    signal => api.get("/admin/overview", { signal }).then(response => response.data),
    []
  );
  const o = data?.overview;
  const value = number => (o ? number : "–");

  return (
    <>
      <PageHeader title="Institution overview" description="Accounts, courses and activity across EduTrack." />
      {error && <Alert tone="danger" className="mb-6">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students" icon={GraduationCap} value={value(o?.users.student.total)}
          hint={o?.users.student.inactive ? `${o.users.student.inactive} deactivated` : undefined} />
        <StatCard label="Teachers" icon={Presentation} value={value(o?.users.teacher.total)}
          hint={o?.users.teacher.inactive ? `${o.users.teacher.inactive} deactivated` : undefined} />
        <StatCard label="Active courses" icon={BookOpen} value={value(o?.courses)} hint={o ? `${o.activeEnrollments} enrollments` : undefined} />
        <StatCard label="Departments" icon={Building2} value={value(o?.departments)} />
        <StatCard label="Assignments" icon={ClipboardList} value={value(o?.assignments)} />
        <StatCard label="Submissions" icon={Inbox} value={value(o?.submissions)} hint={o ? `${o.submissionsThisWeek} in the last 7 days` : undefined} />
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Recent administrative activity"
          actions={<Link to="/admin/audit-log" className="text-[13px] font-medium text-brand-700 hover:text-brand-800">View audit log →</Link>}
        />
        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-8 w-full" />)}</div>
        ) : data?.recentActivity.length ? (
          <ul className="divide-y divide-line">
            {data.recentActivity.map(entry => (
              <li key={entry.id} className="flex items-center justify-between gap-4 px-5 py-3 text-[13px]">
                <span><span className="font-medium">{entry.actorName}</span> {ACTION_LABELS[entry.action] ?? entry.action}</span>
                <span className="shrink-0 text-xs text-fg-subtle">{formatRelative(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={ScrollText} title="No activity yet" />
        )}
      </Card>
    </>
  );
}
