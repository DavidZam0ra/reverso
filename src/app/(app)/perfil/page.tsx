import { requireAccount } from "@/app/_auth/session";
import { SignOutButton } from "@/app/_auth/SignOutButton";
import { Page } from "@/ui/Page";

export const metadata = { title: "Perfil · Reverso" };

export default async function ProfilePage() {
  const { email } = await requireAccount();
  return (
    <Page eyebrow={email} title="Perfil">
      <SignOutButton />
    </Page>
  );
}
