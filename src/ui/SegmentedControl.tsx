"use client";

interface SegmentedControlProps<Value extends string> {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
}

export function SegmentedControl<Value extends string>({ label, options, value, onChange }: SegmentedControlProps<Value>) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-xs rounded-seg border border-border bg-surface p-xs">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-touch min-w-touch flex-auto rounded-cell px-md text-body-sm font-bold text-text-muted transition-colors aria-pressed:bg-surface-2 aria-pressed:text-text"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
