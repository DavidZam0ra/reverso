import type { SportFamily } from "@/domain/sports/sport-family";
import { VisuallyHidden } from "./VisuallyHidden";
import styles from "./chip.module.css";

/** How a session is drawn on the calendar. Never conveyed by color alone. */
export type ChipVariant = "done" | "planned" | "changed" | "missed";

const VARIANT_LABEL: Record<ChipVariant, string> = {
  done: "hecha",
  planned: "planificada",
  changed: "cambiada",
  missed: "no hecha",
};

interface ChipProps {
  label: string;
  family: SportFamily;
  variant: ChipVariant;
}

export function Chip({ label, family, variant }: ChipProps) {
  return (
    <span className={`${styles.chip} ${styles[variant]}`} data-family={family}>
      {label}
      <VisuallyHidden>, {VARIANT_LABEL[variant]}</VisuallyHidden>
    </span>
  );
}
