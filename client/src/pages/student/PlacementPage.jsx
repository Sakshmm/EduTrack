import { useState } from "react";
import { Plus, Target, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { formatRelative } from "../../lib/format";
import {
  Alert, BarChart, Button, Card, CardBody, CardHeader, EmptyState, Input, PageHeader, PageSpinner, ProgressBar,
  ProgressRing, Select, TargetBars
} from "../../components/ui";

const LEVELS = ["0 · Not started", "1 · Beginner", "2 · Basic", "3 · Comfortable", "4 · Strong", "5 · Interview-ready"];

export default function PlacementPage() {
  const { data: fetched, loading, error } = useFetch(signal => api.get("/placement", { signal }).then(response => response.data), []);
  // Every mutation returns the full, recomputed profile; keep the latest.
  const [latest, setLatest] = useState(null);
  const data = latest ?? fetched;

  const mutate = useAsyncAction(async (method, url, body) => setLatest((await api[method](url, body)).data));
  const [skill, setSkill] = useState({ name: "", category: "DSA", level: "2" });
  const [practice, setPractice] = useState({ category: "DSA", problems: "", minutes: "" });

  if (loading && !data) return <PageSpinner label="Loading placement profile" />;
  if (error && !data) return <Alert tone="danger">{error}</Alert>;

  const { profile, report, progress, roles, categories } = data;
  const weekBars = progress.weeks.map(week => ({
    label: new Date(`${week.weekOf}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short" }),
    value: week.problems
  }));

  return (
    <>
      <PageHeader
        title="Placement readiness"
        description="Track your skills against a target role, log practice and see where to focus next."
        actions={
          <Select aria-label="Target role" value={profile.targetRole} className="sm:w-60"
            onChange={event => mutate.run("put", "/placement", { targetRole: event.target.value })}>
            {roles.map(role => <option key={role}>{role}</option>)}
          </Select>
        }
      />
      {mutate.error && <Alert tone="danger" className="mb-4">{mutate.error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title={`Readiness for ${report.role}`} />
          <CardBody className="flex flex-col items-center gap-3 text-center">
            <ProgressRing value={report.readiness} label={`Readiness for ${report.role}`} size={140} caption="ready" />
            <p className="text-xs text-fg-subtle">{report.method}</p>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Skill level vs. role target" description="Bar = your average level (0–5); marker = the level the role expects" />
          <CardBody>
            <TargetBars rows={report.categories.map(item => ({ label: item.category, value: item.level, target: item.target }))} />
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Skill-gap report" description="Largest gaps first, weighted by how much the role needs them" />
          {report.gaps.length ? (
            <ul className="divide-y divide-line">
              {report.gaps.map(gap => (
                <li key={gap.category} className="px-5 py-3">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold">{gap.category}</span>
                    <span className="text-fg-subtle">level {gap.level} → target {gap.target}</span>
                  </div>
                  <p className="mt-1 text-[13px] text-fg-muted">{gap.advice}</p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Target} title="No gaps for this role" description="You meet every target level. Keep practising." />
          )}
        </Card>

        <Card>
          <CardHeader title="This week's goal" />
          <CardBody className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-[13px]"><span>Problems solved</span><span className="tabular-nums">{progress.thisWeek.problems} / {progress.thisWeek.problemGoal}</span></div>
              <ProgressBar value={progress.thisWeek.problemProgress} label="Weekly problems goal" />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[13px]"><span>Practice minutes</span><span className="tabular-nums">{progress.thisWeek.minutes} / {progress.thisWeek.minuteGoal}</span></div>
              <ProgressBar value={progress.thisWeek.minuteProgress} label="Weekly minutes goal" />
            </div>
            <form className="flex items-end gap-2 border-t border-line pt-4" onSubmit={event => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              mutate.run("put", "/placement", { weeklyGoal: { problems: Number(form.get("problems")), minutes: Number(form.get("minutes")) } });
            }}>
              <label className="text-xs">Problems<Input name="problems" type="number" min={0} max={500} defaultValue={profile.weeklyGoal.problems} className="mt-1 h-9" /></label>
              <label className="text-xs">Minutes<Input name="minutes" type="number" min={0} max={5000} defaultValue={profile.weeklyGoal.minutes} className="mt-1 h-9" /></label>
              <Button type="submit" variant="secondary" size="sm" className="h-9">Set goal</Button>
            </form>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="My skills" description={`${profile.skills.length} skill(s) · self-assessed`} />
          <CardBody className="space-y-4">
            <form className="grid gap-2 sm:grid-cols-[1fr_11rem_11rem_auto]" onSubmit={async event => {
              event.preventDefault();
              await mutate.run("post", "/placement/skills", { ...skill, level: Number(skill.level) });
              setSkill(previous => ({ ...previous, name: "" }));
            }}>
              <Input aria-label="Skill name" placeholder="e.g. Binary trees, Express, SQL joins" value={skill.name} onChange={event => setSkill({ ...skill, name: event.target.value })} required maxLength={80} />
              <Select aria-label="Skill category" value={skill.category} onChange={event => setSkill({ ...skill, category: event.target.value })}>
                {categories.map(category => <option key={category}>{category}</option>)}
              </Select>
              <Select aria-label="Skill level" value={skill.level} onChange={event => setSkill({ ...skill, level: event.target.value })}>
                {LEVELS.map((label, value) => <option key={label} value={value}>{label}</option>)}
              </Select>
              <Button type="submit" icon={Plus} loading={mutate.pending}>Add</Button>
            </form>
            {profile.skills.length ? (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {profile.skills.map(item => (
                  <li key={item.id} className="flex items-center gap-3 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{item.name}</p>
                      <p className="text-xs text-fg-subtle">{item.category}</p>
                    </div>
                    <Select aria-label={`Level for ${item.name}`} value={item.level} className="h-8 w-44 text-xs"
                      onChange={event => mutate.run("patch", `/placement/skills/${item.id}`, { level: Number(event.target.value) })}>
                      {LEVELS.map((label, value) => <option key={label} value={value}>{label}</option>)}
                    </Select>
                    <Button variant="ghost" size="sm" aria-label={`Remove ${item.name}`} onClick={() => mutate.run("delete", `/placement/skills/${item.id}`)}>
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Target} title="Add your first skill" description="Rate yourself honestly. The gap report is only as useful as your ratings." className="py-6" />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Log practice" />
          <CardBody className="space-y-4">
            <form className="space-y-2" onSubmit={async event => {
              event.preventDefault();
              const ok = await mutate.run("post", "/placement/practice", {
                category: practice.category, problems: Number(practice.problems || 0), minutes: Number(practice.minutes || 0)
              });
              if (ok) setPractice(previous => ({ ...previous, problems: "", minutes: "" }));
            }}>
              <Select aria-label="Practice category" value={practice.category} onChange={event => setPractice({ ...practice, category: event.target.value })}>
                {categories.map(category => <option key={category}>{category}</option>)}
              </Select>
              <div className="grid grid-cols-2 gap-2">
                <Input aria-label="Problems solved" type="number" min={0} max={500} placeholder="Problems" value={practice.problems} onChange={event => setPractice({ ...practice, problems: event.target.value })} />
                <Input aria-label="Minutes practised" type="number" min={0} max={1440} placeholder="Minutes" value={practice.minutes} onChange={event => setPractice({ ...practice, minutes: event.target.value })} />
              </div>
              <Button type="submit" className="w-full" loading={mutate.pending} disabled={!Number(practice.problems) && !Number(practice.minutes)}>Log practice</Button>
            </form>
            <ul className="space-y-1.5 text-xs text-fg-subtle">
              {profile.recentPractice.slice(0, 5).map(entry => (
                <li key={entry.id} className="flex justify-between">
                  <span>{entry.category}: {entry.problems} problems, {entry.minutes} min</span>
                  <span>{formatRelative(entry.date)}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="Problems solved per week" description={`Last 8 weeks · ${progress.totalProblems} problems in total`} />
          <CardBody><BarChart data={weekBars} label="Problems solved per week, last 8 weeks" /></CardBody>
        </Card>
      </div>
    </>
  );
}
