import type { ReactNode } from "react";
import { Icon } from "./Icon";

/** Optional detail, closed at first so the quick path stays short. */
export function Disclosure({ label, isOpen = false, children }: { label: string; isOpen?: boolean; children: ReactNode }) {
  return (
    <details open={isOpen} className="group">
      <summary className="flex min-h-touch cursor-pointer list-none items-center gap-sm text-title-sm [&::-webkit-details-marker]:hidden">
        <Icon name="chevron-right" className="size-4 transition group-open:rotate-90" />
        {label}
      </summary>
      <div className="flex flex-col gap-lg pt-sm">{children}</div>
    </details>
  );
}
