"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./nav.module.css";

const ICON_PATHS = {
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  goals: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01",
  reports: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  coach: "M4 5h16v11H9l-5 4z",
} as const;

const TABS = [
  { href: "/calendario", label: "Calendario", icon: "calendar" },
  { href: "/objetivos", label: "Objetivos", icon: "goals" },
  { href: "/reportes", label: "Reportes", icon: "reports" },
  { href: "/coach", label: "Coach", icon: "coach" },
] as const;

export function Nav() {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="Principal">
      <ul className={styles.list}>
        {TABS.map((tab) => {
          const isActive = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <li key={tab.href}>
              <Link href={tab.href} className={styles.link} aria-current={isActive ? "page" : undefined}>
                <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
                  <path d={ICON_PATHS[tab.icon]} />
                </svg>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
