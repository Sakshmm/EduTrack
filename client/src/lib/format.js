const dateFormatter = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

export function formatDateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

/** "in 3 days", "tomorrow", "2 hours ago": the coarsest sensible unit. */
export function formatRelative(value, now = Date.now()) {
  const diffMs = new Date(value).getTime() - now;
  const hours = diffMs / 3_600_000;
  if (Math.abs(hours) < 1) return relative.format(Math.round(diffMs / 60_000), "minute");
  if (Math.abs(hours) < 24) return relative.format(Math.round(hours), "hour");
  return relative.format(Math.round(hours / 24), "day");
}

export function hoursUntil(value, now = Date.now()) {
  return (new Date(value).getTime() - now) / 3_600_000;
}

/** "Priya Sharma (Demo)" → "PS": letters only, bracketed parts ignored. */
export function initials(name = "") {
  return name
    .replace(/\(.*?\)/g, " ")
    .split(/\s+/)
    .map(part => part.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join("") || "?";
}
