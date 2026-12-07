import { Link, Navigate } from "react-router-dom";
import {
  BarChart3, Bot, CalendarCheck, ClipboardCheck, HeartHandshake, ShieldCheck, Target, Timer, Users
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { homePathFor } from "../../context/auth-context";
import { Logo } from "../../components/Logo";
import { PageSpinner } from "../../components/ui";

const FEATURES = [
  { icon: ClipboardCheck, title: "Assignments & grading", text: "Course-based assignments, versioned submissions, grades, feedback and a similarity check." },
  { icon: CalendarCheck, title: "Attendance", text: "Daily registers per course, per-student summaries and absence alerts." },
  { icon: BarChart3, title: "Learning analytics", text: "Study time, completion, attendance and grade trends with clear recommendations." },
  { icon: Timer, title: "Focus & calendar", text: "Pomodoro timer, daily goals, streaks and a calendar of everything due." },
  { icon: Bot, title: "Academic Copilot", text: "Topic explanations, practice quizzes, summaries and study plans (currently in demo mode)." },
  { icon: Target, title: "Placement readiness", text: "Skills by category, target roles, a weighted readiness score and a skill-gap report." },
  { icon: Users, title: "Study rooms", text: "Group discussion, shared resources and task lists with progress." },
  { icon: HeartHandshake, title: "Student support", text: "Teachers see who may be falling behind, and why, and can reach out directly." }
];

const ROLES = [
  { title: "Students", text: "Know what is due, track progress, study with others and prepare for placements." },
  { title: "Teachers", text: "Manage courses, assignments, grading and attendance, and support students early." },
  { title: "Administrators", text: "Manage people, departments and courses with a full audit trail." }
];

export default function LandingPage() {
  const { status, user } = useAuth();
  if (status === "checking") return <PageSpinner label="Loading" />;
  if (status === "authenticated") return <Navigate to={homePathFor(user.role)} replace />;

  return (
    <div className="min-h-dvh bg-surface">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Logo />
          <Link to="/login" className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-card hover:bg-brand-700">Sign in</Link>
        </div>
      </header>

      <main>
        <section className="bg-navy-900">
          <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
            <p className="text-xs font-semibold tracking-wider text-brand-400 uppercase">Academic management & student productivity</p>
            <h1 className="mt-4 max-w-3xl text-4xl leading-tight font-semibold tracking-tight text-white sm:text-5xl">
              One workspace for students, teachers and administrators.
            </h1>
            <p className="mt-5 max-w-2xl text-base text-navy-200">
              EduTrack brings courses, assignments, grading, attendance, analytics and study tools together, with role-based access for everyone involved.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/login" className="inline-flex h-11 items-center rounded-lg bg-brand-500 px-5 text-sm font-semibold text-white hover:bg-brand-600">Sign in to EduTrack</Link>
              <a href="#features" className="inline-flex h-11 items-center rounded-lg border border-navy-600 px-5 text-sm font-medium text-navy-200 hover:bg-navy-800 hover:text-white">See the features</a>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-2xl font-semibold tracking-tight">What's inside</h2>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-xl border border-line p-5">
                <span className="grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-700"><Icon className="size-5" aria-hidden="true" /></span>
                <h3 className="mt-4 text-sm font-semibold">{title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-fg-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-line bg-canvas">
          <div className="mx-auto grid max-w-6xl gap-6 px-6 py-16 md:grid-cols-3">
            {ROLES.map(role => (
              <div key={role.title}>
                <h3 className="text-sm font-semibold">{role.title}</h3>
                <p className="mt-1.5 text-[13px] text-fg-muted">{role.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-xs text-fg-subtle">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-4" aria-hidden="true" /> Accounts are created by your institution.</span>
          <span>EduTrack: Plan. Learn. Progress.</span>
        </div>
      </footer>
    </div>
  );
}
