/** Drawn as SVG: the CSP blocks the style attribute a div would need for its width. */
export function ProgressBar({ label, percent }: { label: string; percent: number }) {
  const value = Math.round(Math.min(100, Math.max(0, percent)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className="h-3 w-full overflow-hidden rounded-pill bg-surface-2"
    >
      <svg viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true" className="size-full">
        <rect width={value} height="1" className="fill-accent" />
      </svg>
    </div>
  );
}
