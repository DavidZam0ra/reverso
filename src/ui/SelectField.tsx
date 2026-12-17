import type { SelectHTMLAttributes } from "react";

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> {
  label: string;
  name: string;
  options: readonly SelectOption[];
  /** Shown while nothing is chosen, instead of taking the first option. */
  placeholder?: string;
  /** Shown first, under its own heading. */
  featured?: { label: string; options: readonly SelectOption[]; othersLabel: string };
}

export function SelectField({ label, name, options, placeholder, featured, ...props }: SelectFieldProps) {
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
        {placeholder && !props.value ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {featured && featured.options.length > 0 ? (
          <>
            <optgroup label={featured.label}>
              <Options options={featured.options} />
            </optgroup>
            <optgroup label={featured.othersLabel}>
              <Options options={options} />
            </optgroup>
          </>
        ) : (
          <Options options={options} />
        )}
      </select>
    </div>
  );
}

function Options({ options }: { options: readonly SelectOption[] }) {
  return options.map(({ value, label }) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}
