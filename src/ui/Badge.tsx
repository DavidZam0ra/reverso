import type { ReactNode } from "react";

const TONE_CLASS = {
  solid: "bg-accent text-on-accent",
  accent: "bg-accent-soft text-on-accent-soft",
  warn: "bg-warn-soft text-on-warn-soft",
} as const;

/** solid = cumplida, accent = en línea, warn = por debajo (docs/design.md). */
export function Badge({ tone, children }: { tone: keyof typeof TONE_CLASS; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-xs rounded-pill px-md py-xs text-label-sm font-bold ${TONE_CLASS[tone]}`}>
      {children}
    </span>
  );
}
