import { redirect } from "next/navigation";
import { HOME_PATH } from "@/app/_auth/routes";
import { hasAccepted, requireUser } from "@/app/_auth/session";
import { SignOutButton } from "@/app/_auth/SignOutButton";
import { ActionForm } from "@/app/_forms/ActionForm";
import { Checkbox } from "@/ui/Checkbox";
import { Page } from "@/ui/Page";
import { TextLink } from "@/ui/TextLink";
import { acceptConsent } from "./actions";

export const metadata = { title: "Tus datos · Reverso" };

export default async function ConsentPage() {
  if (await hasAccepted(await requireUser())) redirect(HOME_PATH);
  return (
    <Page eyebrow="Último paso" title="Tus datos">
      <p>
        Reverso guarda tus entrenamientos y datos de salud, como pulsaciones, sensaciones o molestias. Puedes
        descargarlos o borrarlos cuando quieras.
      </p>
      <ActionForm action={acceptConsent} submitLabel="Aceptar y continuar">
        <Checkbox name="accepted" required>
          Acepto la <TextLink href="/privacidad" inline>política de privacidad</TextLink> y que Reverso trate mis datos de
          entrenamiento y salud.
        </Checkbox>
      </ActionForm>
      <SignOutButton />
    </Page>
  );
}
