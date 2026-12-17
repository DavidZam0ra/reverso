import type { ReactNode } from "react";
import { ScreenHeader } from "./ScreenHeader";
import styles from "./page.module.css";

interface PageProps {
  eyebrow?: string;
  title: string;
  children: ReactNode;
}

/** Single-column screen, centred on desktop. */
export function Page({ eyebrow, title, children }: PageProps) {
  return (
    <main className={styles.page}>
      <ScreenHeader eyebrow={eyebrow} title={title} />
      <div className={styles.content}>{children}</div>
    </main>
  );
}
