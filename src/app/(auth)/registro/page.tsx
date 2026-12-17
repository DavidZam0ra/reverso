import Link from "next/link";
import { ActionForm } from "@/app/_forms/ActionForm";
import { MIN_PASSWORD_LENGTH } from "@/application/account/credentials";
import { Field } from "@/ui/Field";
import { Page } from "@/ui/Page";
import { signUp } from "../actions";

export const metadata = { title: "Crear cuenta · Reverso" };

export default function SignUpPage() {
  return (
    <Page eyebrow="Reverso" title="Crear cuenta">
      <ActionForm action={signUp} submitLabel="Crear cuenta">
        <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
        <Field
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="new-password"
          hint={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres.`}
          required
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={128}
        />
      </ActionForm>
      <Link href="/entrar">Ya tengo cuenta</Link>
    </Page>
  );
}
