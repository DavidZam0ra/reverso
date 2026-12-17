import Link from "next/link";
import { ActionForm } from "@/app/_forms/ActionForm";
import { MIN_PASSWORD_LENGTH, passwordResetSchema } from "@/application/account/credentials";
import { Field } from "@/ui/Field";
import { Page } from "@/ui/Page";
import { resetPassword } from "../actions";

export const metadata = { title: "Nueva contraseña · Reverso" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/restablecer">) {
  const token = passwordResetSchema.shape.token.safeParse((await searchParams).token);
  return (
    <Page eyebrow="Reverso" title="Nueva contraseña">
      {token.success ? (
        <ActionForm action={resetPassword} submitLabel="Guardar contraseña">
          <input type="hidden" name="token" value={token.data} />
          <Field
            label="Contraseña nueva"
            name="password"
            type="password"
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
      <Link href="/recuperar">Pedir otro enlace</Link>
    </Page>
  );
}
