"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

interface Destination {
  href: string;
  label: string;
  icon: IconName;
}

const TABS: readonly Destination[] = [
  { href: "/calendario", label: "Calendario", icon: "calendar" },
  { href: "/objetivos", label: "Objetivos", icon: "goals" },
  { href: "/reportes", label: "Reportes", icon: "reports" },
  { href: "/coach", label: "Coach", icon: "coach" },
];

const PROFILE: Destination = { href: "/perfil", label: "Perfil", icon: "user" };

function NavLink({ href, label, icon }: Destination) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className="flex min-h-14 flex-col items-center justify-center gap-xs text-label-sm text-text-muted -outline-offset-2 aria-[current=page]:font-bold aria-[current=page]:text-accent lg:min-h-12 lg:flex-row lg:justify-start lg:gap-md lg:rounded-seg lg:px-md lg:text-body-md lg:aria-[current=page]:bg-surface-2"
    >
      <Icon name={icon} />
      {label}
    </Link>
  );
}

/** Four tabs at the bottom on a phone; a sidebar, with the profile too, on wide screens. */
export function Nav() {
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-nav pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-sidebar lg:border-t-0 lg:border-r lg:px-md lg:py-2xl"
    >
      <p className="hidden px-md pb-2xl text-headline-md uppercase lg:block">Reverso</p>
      <ul className="mx-auto grid max-w-form grid-cols-4 lg:grid-cols-1 lg:gap-xs">
        {TABS.map((tab) => (
          <li key={tab.href}>
            <NavLink {...tab} />
          </li>
        ))}
        <li className="hidden lg:block">
          <NavLink {...PROFILE} />
        </li>
      </ul>
    </nav>
  );
}
