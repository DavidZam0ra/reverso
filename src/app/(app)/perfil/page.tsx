import { Suspense } from "react";
import { hasPassword, requireAccount } from "@/app/_auth/session";
import { SignOutButton } from "@/app/_auth/SignOutButton";
import { profileOf } from "@/app/composition";
import type { AuthenticatedUser } from "@/application/ports/auth-gateway";
import { coachUsagePercent, quotaMonthStart } from "@/domain/account/coach-usage";
import { Card } from "@/ui/Card";
import { ListRow, ListRowLink } from "@/ui/ListRow";
import { Page } from "@/ui/Page";
import { ProgressBar } from "@/ui/ProgressBar";
import { Skeleton } from "@/ui/states";
import { TextLink } from "@/ui/TextLink";
import { DeleteAccount } from "./DeleteAccount";
import { PreferencesCard } from "./PreferencesCard";
import { SportsCard } from "./SportsCard";

export const metadata = { title: "Perfil · Reverso" };

const DOWNLOAD_LINK = "inline-flex min-h-touch items-center self-start text-text underline underline-offset-4";

export default async function ProfilePage() {
  const user = await requireAccount();
  return (
    <Page eyebrow="Tu cuenta" title="Perfil">
      <div className="flex items-center gap-md">
        <span
          aria-hidden="true"
          className="flex size-14 shrink-0 items-center justify-center rounded-pill border border-accent bg-accent-soft text-headline-md text-accent uppercase"
        >
          {user.email.charAt(0)}
        </span>
        <p className="min-w-0 text-title-sm break-words">{user.email}</p>
      </div>
      <Suspense fallback={<Skeleton label="Cargando tu perfil…" />}>
        <ProfileSections user={user} />
      </Suspense>
      <SignOutButton />
    </Page>
  );
}

async function ProfileSections({ user }: { user: AuthenticatedUser }) {
  const profile = profileOf(user);
  const [preferences, catalog, chosen, usage, canConfirmWithPassword] = await Promise.all([
    profile.getPreferences(),
    profile.listCatalog(),
    profile.listChosenSports(),
    profile.getCoachUsage(quotaMonthStart(new Date())),
    hasPassword(),
  ]);
  const usedPercent = coachUsagePercent(usage);
  return (
    <>
      <SportsCard accountId={user.id} catalog={catalog} chosen={chosen} />
      <Card title="Relojes y apps">
        <ListRow label="Garmin" value="Próximamente" />
        <ListRow label="Huawei · Apple Watch" value="Próximamente" />
        <ListRowLink label="Importar historial (archivo)" value=".zip" href="/perfil/importar" />
      </Card>
      <PreferencesCard accountId={user.id} saved={preferences} />
      <Card title="Coach este mes">
        <ListRow label="Plan" value={usage.planName} />
        <ProgressBar label="Uso del coach este mes" percent={usedPercent} />
        <p className="text-body-sm text-text-muted">
          Has usado el <span className="num">{usedPercent}%</span> de tu uso de este mes. El calendario y los reportes no
          gastan nada.
        </p>
      </Card>
      <Card title="Privacidad y datos">
        {/* Plain links: next/link would try to open the files as pages. */}
        <a href="/api/me/trainings" download className={DOWNLOAD_LINK}>
          Descargar mis entrenos (hoja de cálculo)
        </a>
        <a href="/api/me/export" download className={DOWNLOAD_LINK}>
          Descargar todos mis datos (JSON)
        </a>
        <TextLink href="/privacidad">Política de privacidad</TextLink>
        <DeleteAccount hasPassword={canConfirmWithPassword} />
      </Card>
    </>
  );
}
