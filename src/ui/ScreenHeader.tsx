import type { ReactNode } from "react";

interface ScreenHeaderProps {
  eyebrow?: string;
  title: string;
  /** On the right of the title: profile, status badge, view switch. */
  action?: ReactNode;
}

export function ScreenHeader({ eyebrow, title, action }: ScreenHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-md pt-xl pb-lg">
      <div className="min-w-0">
        {eyebrow ? <p className="text-label-eyebrow break-words text-accent uppercase">{eyebrow}</p> : null}
        <h1 className="text-display-lg uppercase">{title}</h1>
      </div>
      {action}
    </header>
  );
}
