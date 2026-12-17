import { requireAccount } from "@/app/_auth/session";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { Page } from "@/ui/Page";
import { EmptyState } from "@/ui/states";

export const metadata = { title: "Coach · Reverso" };

export default async function CoachPage() {
  const { email } = await requireAccount();
  return (
    <Page eyebrow="Tu coach" title="Coach" width="app" action={<ProfileLink email={email} />}>
      <EmptyState title="Todavía no está disponible" description="Aquí podrás preguntar dudas y recibir propuestas de sesiones." />
    </Page>
  );
}
