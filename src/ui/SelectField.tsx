import type { SelectHTMLAttributes } from "react";

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> {
  label: string;
  name: string;
  options: readonly { value: string; label: string }[];
}

export function SelectField({ label, name, options, ...props }: SelectFieldProps) {
  return (
    <div className="flex flex-col gap-xs">
      <label className="text-body-sm text-text-muted" htmlFor={name}>
        {label}
      </label>
      <select
        id={name}
        name={name}
        className="min-h-12 w-full rounded-seg border border-border-control bg-surface px-lg text-input text-text"
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
