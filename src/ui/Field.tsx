import type { InputHTMLAttributes, ReactNode } from "react";

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className"> {
  label: string;
  name: string;
  hint?: string;
  /** A 44 px control drawn inside the field, on the right. */
  trailing?: ReactNode;
}

export function Field({ label, name, hint, trailing, ...props }: FieldProps) {
  const hintId = hint ? `${name}-hint` : undefined;
  return (
    <div className="flex flex-col gap-xs">
      <label className="text-body-sm text-text-muted" htmlFor={name}>
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          name={name}
          aria-describedby={hintId}
          className={`min-h-12 w-full rounded-seg border border-border-control bg-surface pl-lg text-input text-text placeholder:text-text-muted ${trailing ? "pr-12" : "pr-lg"}`}
          {...props}
        />
        {trailing ? <div className="absolute inset-y-0 right-0 flex items-center">{trailing}</div> : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-body-sm text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
