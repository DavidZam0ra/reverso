import { requireAccount } from "@/app/_auth/session";
import { SignOutButton } from "@/app/_auth/SignOutButton";
import { Card } from "@/ui/Card";
import { Page } from "@/ui/Page";
import { TextLink } from "@/ui/TextLink";

export const metadata = { title: "Perfil · Reverso" };

export default async function ProfilePage() {
  const { email } = await requireAccount();
  return (
    <Page eyebrow="Tu cuenta" title="Perfil">
      <div className="flex items-center gap-md">
        <span
          aria-hidden="true"
          className="flex size-14 shrink-0 items-center justify-center rounded-pill border border-accent bg-accent-soft text-headline-md text-accent uppercase"
        >
          {email.charAt(0)}
        </span>
        <p className="min-w-0 text-title-sm break-words">{email}</p>
      </div>
      <Card title="Privacidad y datos">
        <TextLink href="/privacidad">Política de privacidad</TextLink>
      </Card>
      <SignOutButton />
    </Page>
  );
}
