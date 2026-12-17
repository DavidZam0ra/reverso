import type { CalendarSummary } from "@/domain/calendar/calendar-days";

/** Only what there is: no list of zeros. */
export function SummaryLine({ summary }: { summary: CalendarSummary }) {
  const counts = [
    { value: summary.done, one: "hecha", many: "hechas", color: "text-accent" },
    { value: summary.partial, one: "en parte", many: "en parte", color: "text-on-accent-soft" },
    { value: summary.modified, one: "cambiada", many: "cambiadas", color: "text-changed" },
    { value: summary.missed, one: "sin hacer", many: "sin hacer", color: "text-text" },
    { value: summary.daysAway, one: "día fuera", many: "días fuera", color: "text-warn" },
  ].filter(({ value }) => value > 0);
  if (counts.length === 0) return null;
  return (
    <ul aria-label="Resumen" className="flex flex-wrap gap-x-lg gap-y-xs text-body-sm text-text-muted">
      {counts.map(({ value, one, many, color }) => (
        <li key={many}>
          <span className={`num text-mono-sm ${color}`}>{value}</span> {value === 1 ? one : many}
        </li>
      ))}
    </ul>
  );
}
