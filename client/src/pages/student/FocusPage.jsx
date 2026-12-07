import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, Coffee, Flame, Maximize2, Minimize2, Pause, Play, Plus, RotateCcw, Target, Trash2 } from "lucide-react";
import { api, getErrorMessage } from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { formatClock, usePomodoro } from "../../hooks/usePomodoro";
import { cn } from "../../lib/cn";
import { Alert, Button, Card, CardBody, CardHeader, EmptyState, Input, PageHeader, ProgressBar, Select, StatCard } from "../../components/ui";

const DURATIONS = [25, 30, 45, 50, 60];
// Same key and shape as the original dashboard, so existing tasks carry over.
const TASKS_KEY = "edutrack_student_tasks_v1";

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(TASKS_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter(task => typeof task?.id === "string" && typeof task.title === "string") : [];
  } catch {
    return [];
  }
}

/** Personal to-do list kept in this browser (localStorage). */
function PersonalTasks() {
  const [tasks, setTasks] = useState(loadTasks);
  const [title, setTitle] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => { localStorage.setItem(TASKS_KEY, JSON.stringify(tasks)); }, [tasks]);

  const visible = tasks.filter(task => filter === "all" || (filter === "done" ? task.completed : !task.completed));
  const done = tasks.filter(task => task.completed).length;

  return (
    <Card>
      <CardHeader
        title="Personal tasks"
        description={`${done} of ${tasks.length} done · saved in this browser`}
        actions={
          <Select aria-label="Show tasks" value={filter} onChange={event => setFilter(event.target.value)} className="h-8 w-28 text-xs">
            <option value="all">All</option><option value="open">Open</option><option value="done">Done</option>
          </Select>
        }
      />
      <CardBody className="space-y-3">
        <form className="flex gap-2" onSubmit={event => {
          event.preventDefault();
          if (!title.trim()) return;
          setTasks(list => [...list, { id: crypto.randomUUID(), title: title.trim().slice(0, 200), completed: false }]);
          setTitle("");
        }}>
          <Input aria-label="New task" placeholder="Add a task, e.g. Revise chapter 4" value={title} onChange={event => setTitle(event.target.value)} />
          <Button type="submit" icon={Plus} disabled={!title.trim()}>Add</Button>
        </form>
        {visible.length ? (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {visible.map(task => (
              <li key={task.id} className="flex items-center gap-3 px-3 py-2">
                <button type="button" aria-label={task.completed ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
                  onClick={() => setTasks(list => list.map(item => (item.id === task.id ? { ...item, completed: !item.completed } : item)))}
                  className="text-fg-subtle hover:text-brand-600">
                  {task.completed ? <CheckCircle2 className="size-5 text-brand-600" /> : <Circle className="size-5" />}
                </button>
                <span className={cn("flex-1 text-[13px]", task.completed && "text-fg-subtle line-through")}>{task.title}</span>
                <button type="button" aria-label={`Delete "${task.title}"`} onClick={() => setTasks(list => list.filter(item => item.id !== task.id))}
                  className="rounded p-1 text-fg-subtle hover:bg-subtle hover:text-danger-700">
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={CheckCircle2} title={tasks.length ? "Nothing here" : "No tasks yet"} className="py-6" />
        )}
      </CardBody>
    </Card>
  );
}

export default function FocusPage() {
  const { user } = useAuth();
  const goal = user.preferences?.dailyFocusGoalMinutes ?? 120;
  const [saveState, setSaveState] = useState({ tone: null, text: "" });
  const [fullscreen, setFullscreen] = useState(false);
  const panelRef = useRef(null);

  const { data: productivity, reload } = useFetch(signal => api.get("/student/productivity", { signal }).then(response => response.data), []);
  const { data: analytics, reload: reloadAnalytics } = useFetch(signal => api.get("/student/analytics", { signal }).then(response => response.data), []);

  const timer = usePomodoro({
    onFocusComplete: async minutes => {
      try {
        await api.post("/student/focus-sessions", { durationMinutes: minutes });
        setSaveState({ tone: "success", text: `Focus session saved: ${minutes} minutes. Take a short break.` });
        reload();
        reloadAnalytics();
      } catch (error) {
        setSaveState({ tone: "danger", text: `The session finished but could not be saved: ${getErrorMessage(error)}` });
      }
    }
  });

  // Distraction-free mode uses the browser Fullscreen API.
  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : panelRef.current?.requestFullscreen?.());

  // Show the countdown in the tab title while running.
  useEffect(() => {
    const original = document.title;
    if (timer.status === "running") document.title = `${formatClock(timer.remainingMs)} · ${timer.phase === "focus" ? "Focus" : "Break"}`;
    return () => { document.title = original; };
  }, [timer.status, timer.remainingMs, timer.phase]);

  const todayMinutes = productivity?.todayMinutes ?? 0;
  const length = (timer.phase === "focus" ? timer.focusMinutes : timer.breakMinutes) * 60_000;
  const elapsed = Math.round(((length - timer.remainingMs) / length) * 100);

  return (
    <>
      <PageHeader title="Focus" description="Pomodoro timer, daily goal, streaks and your personal task list." />
      {saveState.text && <Alert tone={saveState.tone} className="mb-6">{saveState.text}</Alert>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Today" icon={Target} value={`${todayMinutes} / ${goal} min`} hint={todayMinutes >= goal ? "Daily goal reached" : `${Math.max(0, goal - todayMinutes)} min to go`} />
        <StatCard label="Current streak" icon={Flame} value={analytics ? `${analytics.streak.current} day${analytics.streak.current === 1 ? "" : "s"}` : "–"} hint={analytics ? `Best: ${analytics.streak.best} days` : undefined} />
        <StatCard label="This week" value={productivity ? `${productivity.weeklyMinutes} min` : "–"} hint={productivity ? `${productivity.weeklySessions} session(s)` : undefined} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section ref={panelRef} className={cn("rounded-xl border border-line bg-surface shadow-card", fullscreen && "grid place-items-center rounded-none border-0 bg-navy-900 text-white")}>
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <p className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold", timer.phase === "focus" ? "bg-brand-50 text-brand-700" : "bg-info-50 text-info-700")}>
              {timer.phase === "focus" ? <Target className="size-3.5" /> : <Coffee className="size-3.5" />}
              {timer.phase === "focus" ? "Focus" : "Break"}
            </p>
            <p role="timer" aria-live="off" aria-label={`${timer.phase} time remaining`} className={cn("mt-6 font-semibold tabular-nums tracking-tight", fullscreen ? "text-8xl" : "text-6xl")}>
              {formatClock(timer.remainingMs)}
            </p>
            <ProgressBar value={elapsed} label={`${timer.phase} progress`} className="mt-6 max-w-sm" />

            <div className="mt-8 flex flex-wrap justify-center gap-2">
              {timer.status === "running"
                ? <Button icon={Pause} onClick={timer.pause}>Pause</Button>
                : <Button icon={Play} onClick={timer.start}>{timer.status === "paused" ? "Resume" : "Start"}</Button>}
              <Button variant="secondary" icon={RotateCcw} onClick={timer.reset}>Reset</Button>
              {timer.phase === "break" && <Button variant="ghost" onClick={timer.skipBreak}>Skip break</Button>}
              <Button variant="ghost" icon={fullscreen ? Minimize2 : Maximize2} onClick={toggleFullscreen}>
                {fullscreen ? "Exit focus mode" : "Distraction-free"}
              </Button>
            </div>

            {!fullscreen && (
              <label className="mt-6 flex items-center gap-2 text-[13px] text-fg-muted">
                Focus length
                <Select aria-label="Focus length" value={timer.focusMinutes} disabled={timer.status === "running"} className="h-8 w-28"
                  onChange={event => timer.setFocusMinutes(Number(event.target.value))}>
                  {DURATIONS.map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}
                </Select>
              </label>
            )}
            <p className={cn("mt-4 text-xs", fullscreen ? "text-navy-300" : "text-fg-subtle")}>
              {timer.completedFocus} focus session{timer.completedFocus === 1 ? "" : "s"} completed in this visit. Sessions are saved automatically when the timer ends.
            </p>
          </div>
        </section>

        <PersonalTasks />
      </div>
    </>
  );
}
