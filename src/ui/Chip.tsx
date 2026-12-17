import type { SportFamily } from "@/domain/sports/sport-family";
import { FAMILY_STYLE } from "./sport-family-styles";

/** How a session is drawn on the calendar. Never conveyed by color alone. */
export type ChipVariant = "done" | "partial" | "planned" | "changed" | "missed";

const VARIANT_LABEL: Record<ChipVariant, string> = {
  done: "hecha",
  partial: "en parte",
  planned: "planificada",
  changed: "cambiada",
  missed: "no hecha",
};

function variantClass(family: SportFamily, variant: ChipVariant): string {
  const { text, fill, border } = FAMILY_STYLE[family];
  if (variant === "missed") return "border-transparent bg-surface-2 text-text-muted line-through";
  if (variant === "planned") return `border-dashed ${border} ${text}`;
  return `border-transparent ${fill} ${text}`;
}

/** Half a circle filled: done in part. */
function HalfDone() {
  return (
    <svg viewBox="0 0 8 8" aria-hidden="true" className="size-2 shrink-0">
      <circle cx="4" cy="4" r="3.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M4 .75a3.25 3.25 0 0 0 0 6.5z" fill="currentColor" />
    </svg>
  );
}

interface ChipProps {
  label: string;
  family: SportFamily;
  variant: ChipVariant;
  /** In a calendar cell: less padding and no ellipsis, so more letters of the sport fit. */
  isDense?: boolean;
}

export function Chip({ label, family, variant, isDense = false }: ChipProps) {
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-chip border text-label-sm font-bold ${isDense ? "gap-px px-[2px] lg:gap-xs lg:px-xs" : "gap-xs px-xs"} ${variantClass(family, variant)}`}
    >
      <span className={isDense ? "overflow-hidden whitespace-nowrap" : "truncate"}>{label}</span>
      {variant === "partial" ? <HalfDone /> : null}
      {variant === "changed" ? <span className="size-1.5 shrink-0 rounded-pill bg-changed" /> : null}
      <span className="sr-only">, {VARIANT_LABEL[variant]}</span>
    </span>
  );
}
