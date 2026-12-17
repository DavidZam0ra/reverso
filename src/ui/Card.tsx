import type { ReactNode } from "react";

interface CardProps {
  title?: string;
  children: ReactNode;
}

export function Card({ title, children }: CardProps) {
  return (
    <section className="flex flex-col gap-md rounded-card border border-border bg-surface p-lg">
      {title ? <h2 className="text-title-sm">{title}</h2> : null}
      {children}
    </section>
  );
}
