import type { ReactNode } from "react";
import { Icon } from "./Icon";

interface StateProps {
  title: string;
  description: string;
  /** A button of at least 44 px that solves it. */
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: StateProps) {
  return (
    <section className="flex flex-col items-center gap-md rounded-card border border-border bg-surface px-lg py-3xl text-center">
      <h2 className="text-title-sm">{title}</h2>
      <p className="max-w-form text-text-muted">{description}</p>
      {action}
    </section>
  );
}

export function ErrorState({ title, description, action }: StateProps) {
  return (
    <section role="alert" className="flex flex-col gap-md rounded-card border border-danger bg-surface p-lg">
      <h2 className="flex items-center gap-sm text-title-sm">
        <Icon name="alert" className="size-5 text-danger" />
        {title}
      </h2>
      <p className="text-text-muted">{description}</p>
      {action}
    </section>
  );
}

/** Flat placeholder while the data of a view loads. */
export function Skeleton({ label = "Cargando…", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" className="flex animate-pulse flex-col gap-md">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="h-16 rounded-card bg-surface-2" />
      ))}
    </div>
  );
}
