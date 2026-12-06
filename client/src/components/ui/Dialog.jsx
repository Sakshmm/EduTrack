import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/cn";
import { Button } from "./Button";

/**
 * Modal dialog built on the native <dialog> element: focus trapping,
 * Escape to close and the backdrop come from the browser.
 */
export function Dialog({ open, onClose, title, description, children, footer, size = "md" }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === ref.current) onClose(); }}
      aria-labelledby="dialog-title"
      className={cn(
        "m-auto w-[calc(100%-2rem)] rounded-xl border border-line bg-surface p-0 text-fg shadow-raised",
        "backdrop:bg-navy-950/45 open:animate-fade-in",
        size === "lg" ? "max-w-2xl" : "max-w-lg"
      )}
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div>
              <h2 id="dialog-title" className="text-[15px] font-semibold">{title}</h2>
              {description && <p className="mt-0.5 text-[13px] text-fg-subtle">{description}</p>}
            </div>
            <button type="button" onClick={onClose} className="rounded-md p-1 text-fg-subtle hover:bg-subtle hover:text-fg" aria-label="Close">
              <X className="size-4" aria-hidden="true" />
            </button>
          </header>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <footer className="flex justify-end gap-2 border-t border-line bg-subtle/50 px-5 py-3">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

/** "Are you sure?" dialog. `error` is shown when the action failed (e.g. a 409). */
export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = "Delete", pending, error }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm} loading={pending}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="text-[13px] text-fg-muted">{message}</p>
      {error && <p role="alert" className="mt-3 text-[13px] font-medium text-danger-700">{error}</p>}
    </Dialog>
  );
}
