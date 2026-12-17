import { ActionForm } from "@/app/_forms/ActionForm";
import { MIN_PASSWORD_LENGTH, passwordResetSchema } from "@/application/account/credentials";
import { Page } from "@/ui/Page";
import { PasswordField } from "@/ui/PasswordField";
import { TextLink } from "@/ui/TextLink";
import { resetPassword } from "../actions";

export const metadata = { title: "Nueva contraseña · Reverso" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/restablecer">) {
  const token = passwordResetSchema.shape.token.safeParse((await searchParams).token);
  return (
    <Page eyebrow="Reverso" title="Nueva contraseña">
      {token.success ? (
        <ActionForm action={resetPassword} submitLabel="Guardar contraseña">
          <input type="hidden" name="token" value={token.data} />
          <PasswordField
            label="Contraseña nueva"
            name="password"
            autoComplete="new-password"
            hint={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres.`}
            required
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={128}
          />
        </ActionForm>
      ) : (
        <p>Este enlace no es válido.</p>
      )}
      <TextLink href="/recuperar">Pedir otro enlace</TextLink>
    </Page>
  );
}
