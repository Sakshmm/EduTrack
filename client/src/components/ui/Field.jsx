import { useId } from "react";
import { cn } from "../../lib/cn";

const control =
  "block w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-fg shadow-card " +
  "placeholder:text-fg-subtle/80 transition-[border-color,box-shadow] duration-150 " +
  "focus:border-brand-500 focus:shadow-focus focus:outline-none " +
  "disabled:cursor-not-allowed disabled:bg-subtle disabled:text-fg-subtle " +
  "aria-invalid:border-danger-500 aria-invalid:focus:shadow-[0_0_0_4px_rgb(240_68_56/0.15)]";

export function Input({ className, ...props }) {
  return <input className={cn(control, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }) {
  return <textarea className={cn(control, "min-h-24 py-2.5", className)} {...props} />;
}

export function Select({ className, children, ...props }) {
  return (
    <select className={cn(control, "h-10 pr-8", className)} {...props}>
      {children}
    </select>
  );
}

/**
 * Label + control + hint/error, wired up for screen readers.
 * `children` is a render function that receives the props to spread on the
 * control: <FormField label="Email">{p => <Input {...p} />}</FormField>
 */
export function FormField({ label, hint, error, className, children }) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error || hint;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-[13px] font-medium text-fg">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": message ? messageId : undefined
      })}
      {message && (
        <p id={messageId} className={cn("text-xs", error ? "text-danger-700" : "text-fg-subtle")}>
          {message}
        </p>
      )}
    </div>
  );
}
