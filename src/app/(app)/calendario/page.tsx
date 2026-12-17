import { requireAccount } from "@/app/_auth/session";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { Page } from "@/ui/Page";
import { EmptyState } from "@/ui/states";

export const metadata = { title: "Calendario · Reverso" };

export default async function CalendarPage() {
  const { email } = await requireAccount();
  return (
    <Page eyebrow="Tu mes" title="Calendario" width="app" action={<ProfileLink email={email} />}>
      <EmptyState title="Todavía no está disponible" description="Aquí verás tu mes: lo que planeas, lo que haces y lo que cambia." />
    </Page>
  );
}
