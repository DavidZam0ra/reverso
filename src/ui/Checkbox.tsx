import type { InputHTMLAttributes, ReactNode } from "react";

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className"> {
  children: ReactNode;
}

export function Checkbox({ children, ...props }: CheckboxProps) {
  return (
    <label className="flex min-h-touch items-center gap-md text-body-md">
      <input type="checkbox" className="size-[22px] shrink-0 accent-accent" {...props} />
      <span>{children}</span>
    </label>
  );
}
