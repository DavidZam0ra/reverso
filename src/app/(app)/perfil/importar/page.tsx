import { Suspense } from "react";
import { requireAccount } from "@/app/_auth/session";
import { profileOf, trainingHistoryOf } from "@/app/composition";
import type { AuthenticatedUser } from "@/application/ports/auth-gateway";
import { Page } from "@/ui/Page";
import { Skeleton } from "@/ui/states";
import { TextLink } from "@/ui/TextLink";
import { toSportOptions } from "../../_training/sports";
import { HistoryImport } from "./HistoryImport";

export const metadata = { title: "Importar historial · Reverso" };

export default async function ImportPage() {
  const user = await requireAccount();
  return (
    <Page eyebrow="Tu cuenta" title="Importar historial">
      <TextLink href="/perfil">Volver al perfil</TextLink>
      <Suspense fallback={<Skeleton label="Preparando…" rows={2} />}>
        <Importer user={user} />
      </Suspense>
    </Page>
  );
}

async function Importer({ user }: { user: AuthenticatedUser }) {
  const profile = profileOf(user);
  const [catalog, chosen, preferences, known] = await Promise.all([
    profile.listCatalog(),
    profile.listChosenSports(),
    profile.getPreferences(),
    trainingHistoryOf(user).workoutKeys(),
  ]);
  return <HistoryImport accountId={user.id} sports={toSportOptions(catalog, chosen)} timeZone={preferences.timezone} known={known} />;
}
