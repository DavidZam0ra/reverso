import { Icon } from "./Icon";

/** Discreet notice of what this device has not uploaded yet. Nothing to show when all is saved. */
export function SyncPill({ isOnline, pending }: { isOnline: boolean; pending: number }) {
  if (isOnline && pending === 0) return null;
  const parts = [
    isOnline ? "" : "Sin conexión",
    pending > 0 ? `${pending} ${pending === 1 ? "cambio" : "cambios"} por sincronizar` : "",
  ].filter(Boolean);
  return (
    <p className="num inline-flex items-center gap-sm rounded-pill border border-border-strong bg-surface px-md py-xs text-mono-sm text-text-muted">
      <Icon name={isOnline ? "upload" : "alert"} className="size-4 text-warn" />
      {parts.join(" · ")}
    </p>
  );
}
