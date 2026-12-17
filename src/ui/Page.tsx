import type { ReactNode } from "react";
import { ScreenHeader } from "./ScreenHeader";

const WIDTH_CLASS = { form: "max-w-form", app: "max-w-app" } as const;

interface PageProps {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
  /** form: one narrow column. app: up to 1000 px, for the calendar and reports. */
  width?: keyof typeof WIDTH_CLASS;
  children: ReactNode;
}

export function Page({ eyebrow, title, action, width = "form", children }: PageProps) {
  return (
    <main className={`mx-auto w-full px-lg pb-3xl ${WIDTH_CLASS[width]}`}>
      <ScreenHeader eyebrow={eyebrow} title={title} action={action} />
      <div className="flex flex-col gap-lg">{children}</div>
    </main>
  );
}
