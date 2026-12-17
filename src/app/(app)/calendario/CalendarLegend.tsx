import { Chip } from "@/ui/Chip";

const ITEMS = [
  { variant: "done", label: "Hecha" },
  { variant: "partial", label: "En parte" },
  { variant: "planned", label: "Plan" },
  { variant: "changed", label: "Cambiada" },
  { variant: "missed", label: "No hecha" },
] as const;

/** Hidden from screen readers: each day already says its statuses. */
export function CalendarLegend() {
  return (
    <div aria-hidden="true" className="flex flex-wrap items-center gap-sm">
      {ITEMS.map(({ variant, label }) => (
        <Chip key={variant} label={label} family="other" variant={variant} />
      ))}
      <span className="travel-hatch rounded-chip border border-border px-xs text-label-sm font-bold text-warn">Fuera</span>
    </div>
  );
}
