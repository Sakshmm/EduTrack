import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "../../lib/cn";

const BADGE_TONES = {
  neutral: "bg-subtle text-fg-muted ring-line",
  brand: "bg-brand-50 text-brand-700 ring-brand-200",
  success: "bg-success-50 text-success-700 ring-success-700/20",
  warning: "bg-warning-50 text-warning-700 ring-warning-700/20",
  danger: "bg-danger-50 text-danger-700 ring-danger-700/20",
  info: "bg-info-50 text-info-700 ring-info-700/20"
};

export function Badge({ tone = "neutral", className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        BADGE_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

const ALERT_TONES = {
  info: { icon: Info, className: "border-info-700/20 bg-info-50 text-info-700" },
  success: { icon: CheckCircle2, className: "border-success-700/20 bg-success-50 text-success-700" },
  warning: { icon: TriangleAlert, className: "border-warning-700/20 bg-warning-50 text-warning-700" },
  danger: { icon: AlertCircle, className: "border-danger-700/20 bg-danger-50 text-danger-700" }
};

export function Alert({ tone = "info", title, className, children }) {
  const { icon: Icon, className: toneClass } = ALERT_TONES[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex gap-2.5 rounded-lg border px-3.5 py-3 text-[13px] animate-fade-in", toneClass, className)}
    >
      <Icon className="mt-px size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5", "text-fg-muted")}>{children}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {Icon && (
        <div className="mb-3 grid size-10 place-items-center rounded-lg border border-line bg-subtle text-fg-subtle">
          <Icon className="size-5" aria-hidden="true" />
        </div>
      )}
      <p className="text-sm font-semibold text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-fg-subtle">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-subtle", className)} />;
}
