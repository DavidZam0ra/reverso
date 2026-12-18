import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

const ROW_CLASS = "flex min-h-touch w-full items-center justify-between gap-md text-left text-body-md";

interface ListRowProps {
  label: string;
  value: ReactNode;
}

/** A setting that is only read. */
export function ListRow({ label, value }: ListRowProps) {
  return (
    <div className={ROW_CLASS}>
      <span>{label}</span>
      <span className="text-right text-text-muted">{value}</span>
    </div>
  );
}

/** A setting that opens something. */
export function ListRowButton({ label, value, onClick }: ListRowProps & { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={ROW_CLASS}>
      <span>{label}</span>
      <span className="flex items-center gap-xs text-right text-text-muted">
        {value}
        <Icon name="chevron-right" className="size-4" />
      </span>
    </button>
  );
}

/** A setting that goes to its own screen. */
export function ListRowLink({ label, value, href }: ListRowProps & { href: string }) {
  return (
    <Link href={href} className={ROW_CLASS}>
      <span>{label}</span>
      <span className="flex items-center gap-xs text-right text-text-muted">
        {value}
        <Icon name="chevron-right" className="size-4" />
      </span>
    </Link>
  );
}
