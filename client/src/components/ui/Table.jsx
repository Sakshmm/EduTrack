import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../../lib/cn";
import { Button } from "./Button";

/** Horizontally scrollable table with the design-system styles. */
export function Table({ className, children, minWidth = 640 }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full text-left text-[13px]", className)} style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export function THead({ children }) {
  return (
    <thead className="border-b border-line bg-subtle/60 text-xs text-fg-subtle">
      <tr>{children}</tr>
    </thead>
  );
}

export function Th({ className, children, ...props }) {
  return <th scope="col" className={cn("px-5 py-2.5 font-medium", className)} {...props}>{children}</th>;
}

export function TBody({ children }) {
  return <tbody className="divide-y divide-line">{children}</tbody>;
}

export function Td({ className, children, ...props }) {
  return <td className={cn("px-5 py-3 align-middle", className)} {...props}>{children}</td>;
}

/** "Page 2 of 5" with previous/next buttons. Hidden when there is one page. */
export function Pagination({ pagination, onChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total } = pagination;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[13px] text-fg-subtle">
      <span>Page {page} of {totalPages} · {total} total</span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
