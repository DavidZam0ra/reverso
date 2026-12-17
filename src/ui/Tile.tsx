const TONE_CLASS = {
  default: "text-text",
  accent: "text-accent",
  warn: "text-warn",
  changed: "text-changed",
  muted: "text-text-muted",
} as const;

interface TileProps {
  value: string;
  label: string;
  tone?: keyof typeof TONE_CLASS;
}

export function Tile({ value, label, tone = "default" }: TileProps) {
  return (
    <div className="flex flex-col gap-xs rounded-card border border-border bg-surface p-md">
      <span className={`num text-mono-lg ${TONE_CLASS[tone]}`}>{value}</span>
      <span className="text-label-sm text-text-muted">{label}</span>
    </div>
  );
}
