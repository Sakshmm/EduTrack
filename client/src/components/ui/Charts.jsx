import { cn } from "../../lib/cn";

/**
 * Dependency-free SVG charts drawn with the design tokens.
 * Each chart has an accessible label and a visually hidden data table.
 */

/** Vertical bar chart. data: [{ label, value }]. */
export function BarChart({ data, label, unit = "", height = 160, className, tone = "brand", max: fixedMax }) {
  const max = fixedMax ?? Math.max(1, ...data.map(item => item.value));
  const barColor = tone === "navy" ? "fill-navy-600" : "fill-brand-500";
  const width = 100 / Math.max(1, data.length);

  return (
    <figure className={cn("w-full", className)}>
      <svg viewBox={`0 0 100 ${height / 2}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label={label}>
        {[0.25, 0.5, 0.75].map(fraction => (
          <line key={fraction} x1="0" x2="100" y1={(height / 2) * fraction} y2={(height / 2) * fraction}
            className="stroke-line" strokeWidth="0.3" vectorEffect="non-scaling-stroke" />
        ))}
        {data.map((item, index) => {
          const barHeight = (item.value / max) * (height / 2 - 2);
          return (
            <rect
              key={item.label}
              x={index * width + width * 0.2}
              y={height / 2 - barHeight}
              width={width * 0.6}
              height={Math.max(barHeight, item.value ? 0.6 : 0)}
              rx="0.8"
              className={cn(barColor, "transition-all duration-500")}
            >
              <title>{`${item.label}: ${item.value}${unit}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="mt-2 grid text-center text-[11px] text-fg-subtle" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
        {data.map(item => <span key={item.label} className="truncate px-0.5">{item.label}</span>)}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{data.map(item => <tr key={item.label}><th>{item.label}</th><td>{item.value}{unit}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/** Circular progress ring with the value in the middle (0–100). */
export function ProgressRing({ value, label, size = 120, caption }) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const tone = clamped >= 75 ? "stroke-brand-500" : clamped >= 50 ? "stroke-warning-500" : "stroke-danger-500";

  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="-rotate-90" width={size} height={size} role="img" aria-label={`${label}: ${clamped}%`}>
        <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" className="stroke-subtle" />
        <circle
          cx="50" cy="50" r={radius} fill="none" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={circumference * (1 - clamped / 100)}
          className={cn(tone, "transition-[stroke-dashoffset] duration-700")}
        />
      </svg>
      <div className="absolute text-center">
        <p className="text-2xl font-semibold tabular-nums">{clamped}%</p>
        {caption && <p className="text-[11px] text-fg-subtle">{caption}</p>}
      </div>
    </div>
  );
}

/** Horizontal bars comparing a value with a target (e.g. skill level vs required). */
export function TargetBars({ rows, max = 5 }) {
  return (
    <ul className="space-y-3">
      {rows.map(row => (
        <li key={row.label}>
          <div className="mb-1 flex justify-between text-[13px]">
            <span className="font-medium">{row.label}</span>
            <span className="tabular-nums text-fg-subtle">{row.valueLabel ?? `${row.value} / ${row.target}`}</span>
          </div>
          <div className="relative h-2 rounded-full bg-subtle" role="img" aria-label={`${row.label}: ${row.value} of ${row.target}`}>
            <div className={cn("h-full rounded-full transition-[width] duration-500", row.value >= row.target ? "bg-brand-500" : "bg-warning-500")}
              style={{ width: `${Math.min(100, (row.value / max) * 100)}%` }} />
            <span className="absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 rounded bg-navy-700" style={{ left: `${(row.target / max) * 100}%` }} aria-hidden="true" />
          </div>
        </li>
      ))}
    </ul>
  );
}
