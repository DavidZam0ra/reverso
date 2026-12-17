import type { SportFamily } from "@/domain/sports/sport-family";
import { FAMILY_STYLE } from "./sport-family-styles";

/** How a session is drawn on the calendar. Never conveyed by color alone. */
export type ChipVariant = "done" | "planned" | "changed" | "missed";

const VARIANT_LABEL: Record<ChipVariant, string> = {
  done: "hecha",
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

interface ChipProps {
  label: string;
  family: SportFamily;
  variant: ChipVariant;
}

export function Chip({ label, family, variant }: ChipProps) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-xs rounded-chip border px-xs text-label-sm font-bold ${variantClass(family, variant)}`}
    >
      <span className="truncate">{label}</span>
      {variant === "changed" ? <span className="size-1.5 shrink-0 rounded-pill bg-changed" /> : null}
      <span className="sr-only">, {VARIANT_LABEL[variant]}</span>
    </span>
  );
}
