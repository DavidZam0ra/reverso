import Link from "next/link";
import type { ComponentProps } from "react";

interface TextLinkProps extends Omit<ComponentProps<typeof Link>, "className"> {
  /** Inside a sentence: keeps the line height instead of the 44 px touch target. */
  inline?: boolean;
}

export function TextLink({ inline = false, ...props }: TextLinkProps) {
  const layout = inline ? "" : "inline-flex min-h-touch items-center self-start";
  return <Link className={`text-text underline underline-offset-4 ${layout}`} {...props} />;
}
