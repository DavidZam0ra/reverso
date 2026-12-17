import { requireAccount } from "@/app/_auth/session";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { Page } from "@/ui/Page";
import { EmptyState } from "@/ui/states";

export const metadata = { title: "Objetivos · Reverso" };

export default async function GoalsPage() {
  const { email } = await requireAccount();
  return (
    <Page eyebrow="Tus metas" title="Objetivos" width="app" action={<ProfileLink email={email} />}>
      <EmptyState title="Todavía no está disponible" description="Aquí verás tus competiciones y cuánto llevas del camino." />
    </Page>
  );
}
