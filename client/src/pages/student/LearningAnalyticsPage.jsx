import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, Flame, Lightbulb } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { cn } from "../../lib/cn";
import { Alert, BarChart, Card, CardBody, CardHeader, EmptyState, PageHeader, PageSpinner, Select, TargetBars } from "../../components/ui";

const shortDate = key => new Date(`${key}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

function Change({ now, before, unit = "" }) {
  if (before == null || now == null || before === 0) return <span className="text-xs text-fg-subtle">no earlier data</span>;
  const change = Math.round(((now - before) / before) * 100);
  const up = change >= 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", up ? "text-success-700" : "text-danger-700")}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {Math.abs(change)}% vs previous ({before}{unit})
    </span>
  );
}

function Kpi({ label, value, children }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
      <p className="text-[13px] font-medium text-fg-subtle">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

export default function LearningAnalyticsPage() {
  const [range, setRange] = useState("week");
  const { data, loading, error } = useFetch(signal => api.get("/student/analytics", { signal, params: { range } }).then(response => response.data), [range]);

  if (loading && !data) return <PageSpinner label="Loading analytics" />;
  if (error && !data) return <Alert tone="danger">{error}</Alert>;

  const studyBars = data.studyByDay.map(day => ({
    label: range === "week" ? new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" }) : shortDate(day.date).split(" ")[0],
    value: day.minutes
  }));
  const completionBars = data.completionTrend.map(week => ({ label: shortDate(week.weekOf), value: week.percentage ?? 0 }));
  const attendanceBars = data.attendanceTrend.map(week => ({ label: shortDate(week.weekOf), value: week.percentage ?? 0 }));

  return (
    <>
      <PageHeader
        title="Learning analytics"
        description={`${shortDate(data.period.from)} – ${shortDate(data.period.to)}, compared with the ${range === "week" ? "previous week" : "previous 30 days"}.`}
        actions={
          <Select aria-label="Report period" value={range} onChange={event => setRange(event.target.value)} className="w-40">
            <option value="week">Weekly report</option>
            <option value="month">Monthly report</option>
          </Select>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Study time" value={`${data.period.studyMinutes} min`}><Change now={data.period.studyMinutes} before={data.previous.studyMinutes} unit=" min" /></Kpi>
        <Kpi label="Active study days" value={`${data.period.activeDays}`}><span className="text-xs text-fg-subtle">Daily goal: {data.dailyGoalMinutes} min</span></Kpi>
        <Kpi label="Submissions" value={`${data.period.submissions}`}><Change now={data.period.submissions} before={data.previous.submissions} /></Kpi>
        <Kpi label="Average grade" value={data.period.averagePercentage == null ? "No grades" : `${data.period.averagePercentage}%`}>
          <span className="inline-flex items-center gap-1 text-xs text-fg-subtle"><Flame className="size-3.5 text-warning-500" /> {data.streak.current}-day focus streak</span>
        </Kpi>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader title="Study minutes per day" description="From completed focus sessions" />
          <CardBody>
            {studyBars.some(bar => bar.value) ? <BarChart data={studyBars} label="Study minutes per day" unit=" min" height={180} />
              : <EmptyState icon={Flame} title="No focus sessions in this period" description="Use the Focus page; sessions are recorded automatically." className="py-6" />}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Assignment completion" description="Share of work due each week that you submitted (last 8 weeks)" />
          <CardBody><BarChart data={completionBars} label="Assignment completion percentage per week" unit="%" max={100} /></CardBody>
        </Card>

        <Card>
          <CardHeader title="Attendance trend" description="Weekly attendance percentage (last 8 weeks)" />
          <CardBody>
            {data.attendanceTrend.some(week => week.percentage != null)
              ? <BarChart data={attendanceBars} label="Attendance percentage per week" unit="%" max={100} tone="navy" />
              : <EmptyState title="No attendance recorded yet" className="py-6" />}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Performance by course" description="Average grade per course (0–100%)" />
          <CardBody>
            {data.gradesByCourse.length
              ? <TargetBars max={100} rows={data.gradesByCourse.map(row => ({ label: `${row.code} (${row.graded} graded)`, value: row.averagePercentage, target: 70, valueLabel: `${row.averagePercentage}%` }))} />
              : <EmptyState title="No graded work yet" className="py-6" />}
            {data.gradesByCourse.length > 0 && <p className="mt-3 text-xs text-fg-subtle">Marker = 70% reference line.</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recommendations" description="Rule-based, from your own data" />
          <ul className="space-y-3 px-5 py-4">
            {data.recommendations.map(tip => (
              <li key={tip} className="flex gap-2.5 text-[13px] text-fg-muted">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning-500" aria-hidden="true" /> {tip}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
