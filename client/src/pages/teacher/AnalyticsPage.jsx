import { BarChart3, ClipboardList, Inbox, RefreshCw, Users } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { formatDateTime } from "../../lib/format";
import {
  Alert, BarChart, Button, Card, CardHeader, EmptyState, PageHeader, ProgressBar, Skeleton, StatCard
} from "../../components/ui";

const loadAnalytics = signal => api.get("/teacher/analytics", { signal }).then(response => response.data);

function percent(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export default function AnalyticsPage() {
  const { data, loading, error, reload } = useFetch(loadAnalytics, []);
  const overview = data?.overview;
  const rows = data?.assignments ?? [];

  return (
    <>
      <PageHeader
        title="Class analytics"
        description="Submission progress across the assignments you have published."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={reload} disabled={loading}>Refresh</Button>}
      />

      {error && <Alert tone="danger" title="Could not load analytics" className="mb-6">{error}</Alert>}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Assignments" icon={ClipboardList} value={overview?.totalAssignments ?? "–"} />
        <StatCard label="Students" icon={Users} value={overview?.totalStudents ?? "–"} />
        <StatCard
          label="Submissions"
          icon={Inbox}
          value={overview?.totalSubmissions ?? "–"}
          hint={overview ? `${overview.pendingSubmissions} still pending` : undefined}
        />
        <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-fg-subtle">Completion rate</p>
            <BarChart3 className="size-4 text-fg-subtle" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
            {overview ? `${overview.completionRate}%` : "–"}
          </p>
          <ProgressBar value={overview?.completionRate} label="Overall completion rate" className="mt-3" />
        </div>
      </div>

      {rows.length > 0 && (
        <Card className="mb-6">
          <CardHeader title="Completion by assignment" description="Percentage of each course roster that has submitted" />
          <div className="px-5 py-4">
            <BarChart
              data={rows.slice(-10).map(row => ({ label: row.title.slice(0, 12), value: percent(row.submissionCount, row.submissionCount + row.pendingCount) }))}
              label="Submission completion percentage per assignment"
              unit="%"
              max={100}
            />
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="By assignment" description="Expected submissions are based on each course roster." />

        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map(key => <Skeleton key={key} className="h-10 w-full" />)}
          </div>
        ) : rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="border-b border-line bg-subtle/60 text-xs text-fg-subtle">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-medium">Assignment</th>
                  <th scope="col" className="px-5 py-2.5 font-medium">Due</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Submitted</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Pending</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Graded</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Avg. score</th>
                  <th scope="col" className="w-48 px-5 py-2.5 font-medium">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(row => {
                  const completion = percent(row.submissionCount, row.submissionCount + row.pendingCount);
                  return (
                    <tr key={row.id} className="hover:bg-subtle/40">
                      <td className="px-5 py-3 font-medium text-fg">
                        {row.title}
                        {row.course && <span className="ml-2 text-xs font-medium text-brand-700">{row.course.code}</span>}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap text-fg-muted">{formatDateTime(row.dueDate)}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{row.submissionCount}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{row.pendingCount}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{row.gradedCount}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{row.averagePercentage == null ? "—" : `${row.averagePercentage}%`}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <ProgressBar value={completion} label={`${row.title} completion`} />
                          <span className="w-9 text-right text-xs tabular-nums text-fg-muted">{completion}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={ClipboardList}
            title="No assignments yet"
            description="Create an assignment from your dashboard to start tracking submissions."
          />
        )}
      </Card>
    </>
  );
}
