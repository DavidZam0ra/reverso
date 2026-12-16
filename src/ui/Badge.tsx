import type { ReactNode } from "react";
import styles from "./badge.module.css";

/** solid = cumplida, accent = en línea, warn = por debajo (docs/diseno.md). */
type BadgeTone = "solid" | "accent" | "warn";

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}
