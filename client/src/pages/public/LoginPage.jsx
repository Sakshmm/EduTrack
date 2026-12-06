import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { CalendarClock, Eye, EyeOff, FileCheck2, Timer } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { homePathFor } from "../../context/auth-context";
import { getErrorMessage } from "../../lib/api";
import { Alert, Button, FormField, Input, PageSpinner } from "../../components/ui";
import { Logo } from "../../components/Logo";
import { cn } from "../../lib/cn";

const ROLES = [
  { value: "student", label: "Student" },
  { value: "teacher", label: "Teacher" },
  { value: "admin", label: "Admin" }
];

const HIGHLIGHTS = [
  { icon: FileCheck2, text: "Submit assignments and get teacher feedback in one place." },
  { icon: CalendarClock, text: "See which deadlines are at risk before they slip." },
  { icon: Timer, text: "Track focused study time and weekly progress." }
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateForm({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = "Enter your email address.";
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Enter a valid email address.";
  if (!password) errors.password = "Enter your password.";
  return errors;
}

/** Only follow a redirect back to an in-app path the role can open. */
function safeRedirect(from, role) {
  const home = homePathFor(role);
  return typeof from === "string" && from.startsWith(home) ? from : home;
}

export default function LoginPage() {
  const { status, user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: "", password: "", role: "student" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (status === "checking") return <PageSpinner label="Checking your session" />;
  if (status === "authenticated") return <Navigate to={homePathFor(user.role)} replace />;

  function update(field) {
    return event => {
      setForm(previous => ({ ...previous, [field]: event.target.value }));
      setFieldErrors(previous => ({ ...previous, [field]: undefined }));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const errors = validateForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      const signedIn = await login(form);
      navigate(safeRedirect(location.state?.from, signedIn.role), { replace: true });
    } catch (error) {
      setServerError(getErrorMessage(error, "Login failed. Please try again."));
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-10 lg:flex xl:p-14">
        <Logo inverted />

        <div className="max-w-md">
          <p className="text-xs font-semibold tracking-wider text-brand-400 uppercase">Your academic workspace</p>
          <h1 className="mt-4 text-4xl leading-[1.15] font-semibold tracking-tight text-white">
            Learn better.
            <br />
            Stay organised.
          </h1>
          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-3 text-sm text-navy-200">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-navy-800 text-brand-400">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="pt-1.5">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-navy-300">EduTrack: Plan. Learn. Progress.</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />

          <h2 className="text-2xl font-semibold tracking-tight text-fg">Sign in to EduTrack</h2>
          <p className="mt-1.5 text-[13px] text-fg-subtle">Enter your account details to continue.</p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            <fieldset>
              <legend className="mb-1.5 text-[13px] font-medium text-fg">Account type</legend>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-subtle p-1">
                {ROLES.map(role => (
                  <label
                    key={role.value}
                    className={cn(
                      "cursor-pointer rounded-md py-1.5 text-center text-[13px] font-medium transition-colors",
                      "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-500",
                      form.role === role.value ? "bg-surface text-fg shadow-card" : "text-fg-subtle hover:text-fg"
                    )}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={role.value}
                      checked={form.role === role.value}
                      onChange={update("role")}
                      className="sr-only"
                    />
                    {role.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <FormField label="Email address" error={fieldErrors.email}>
              {props => (
                <Input
                  {...props}
                  type="email"
                  autoComplete="username"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={update("email")}
                />
              )}
            </FormField>

            <FormField label="Password" error={fieldErrors.password}>
              {props => (
                <div className="relative">
                  <Input
                    {...props}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={update("password")}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(shown => !shown)}
                    className="absolute inset-y-0 right-0 grid w-10 place-items-center text-fg-subtle hover:text-fg"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              )}
            </FormField>

            {serverError && <Alert tone="danger">{serverError}</Alert>}

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <p className="mt-10 text-center text-xs text-fg-subtle">
            Accounts are created by your institution. Contact your administrator for access.
          </p>
        </div>
      </main>
    </div>
  );
}
