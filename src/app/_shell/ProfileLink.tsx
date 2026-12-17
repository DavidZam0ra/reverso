import Link from "next/link";

/** The way to the profile on a phone; wide screens have it in the sidebar. */
export function ProfileLink({ email }: { email: string }) {
  return (
    <Link
      href="/perfil"
      aria-label="Perfil"
      className="flex size-touch shrink-0 items-center justify-center rounded-pill border border-accent bg-accent-soft text-title-sm text-accent uppercase lg:hidden"
    >
      {email.charAt(0)}
    </Link>
  );
}
