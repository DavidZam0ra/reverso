import { requireAccount } from "@/app/_auth/session";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { Page } from "@/ui/Page";
import { EmptyState } from "@/ui/states";

export const metadata = { title: "Reportes · Reverso" };

export default async function ReportsPage() {
  const { email } = await requireAccount();
  return (
    <Page eyebrow="Cómo vas" title="Reportes" width="app" action={<ProfileLink email={email} />}>
      <EmptyState title="Todavía no está disponible" description="Aquí verás tu evolución por semana, mes y año." />
    </Page>
  );
}
