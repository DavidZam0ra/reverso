import type { InputHTMLAttributes } from "react";
import { Icon } from "./Icon";

interface FileButtonProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className"> {
  label: string;
}

/** The native file input, covered by its label: it keeps the keyboard and the screen reader working. */
export function FileButton({ label, ...props }: FileButtonProps) {
  return (
    <label className="relative inline-flex min-h-touch w-full cursor-pointer items-center justify-center gap-sm rounded-seg border border-border-strong bg-surface-2 px-lg text-title-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent has-disabled:opacity-50">
      <Icon name="upload" className="size-5" />
      {label}
      <input type="file" className="sr-only" {...props} />
    </label>
  );
}
