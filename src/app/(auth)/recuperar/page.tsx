import { ActionForm } from "@/app/_forms/ActionForm";
import { Field } from "@/ui/Field";
import { Page } from "@/ui/Page";
import { TextLink } from "@/ui/TextLink";
import { requestPasswordReset } from "../actions";

export const metadata = { title: "Recuperar contraseña · Reverso" };

export default function RequestPasswordResetPage() {
  return (
    <Page eyebrow="Reverso" title="Recuperar contraseña">
      <ActionForm action={requestPasswordReset} submitLabel="Enviar enlace">
        <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
      </ActionForm>
      <TextLink href="/entrar">Volver a entrar</TextLink>
    </Page>
  );
}
