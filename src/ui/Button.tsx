import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

const VARIANT_CLASS = {
  primary: "bg-accent text-on-accent",
  secondary: "border border-border-strong bg-surface-2 text-text",
  danger: "border border-danger text-danger",
} as const;

interface ButtonStyle {
  variant?: keyof typeof VARIANT_CLASS;
  block?: boolean;
}

function buttonClass({ variant = "primary", block = false }: ButtonStyle): string {
  return `inline-flex min-h-touch min-w-touch items-center justify-center gap-sm rounded-seg px-lg text-title-sm transition active:scale-[0.98] disabled:opacity-50 ${VARIANT_CLASS[variant]} ${block ? "w-full" : ""}`;
}

type ButtonProps = ButtonStyle & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">;

export function Button({ variant, block, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, block })} {...props} />;
}

type ButtonLinkProps = ButtonStyle & Omit<ComponentProps<typeof Link>, "className">;

/** Looks like a button, goes somewhere. */
export function ButtonLink({ variant, block, ...props }: ButtonLinkProps) {
  return <Link className={buttonClass({ variant, block })} {...props} />;
}
