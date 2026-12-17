import type { TextareaHTMLAttributes } from "react";

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> {
  label: string;
  name: string;
}

export function TextArea({ label, name, rows = 3, ...props }: TextAreaProps) {
  return (
    <div className="flex flex-col gap-xs">
      <label className="text-body-sm text-text-muted" htmlFor={name}>
        {label}
      </label>
      <textarea
        id={name}
        name={name}
        rows={rows}
        className="w-full rounded-seg border border-border-control bg-surface px-lg py-md text-input text-text"
        {...props}
      />
    </div>
  );
}
