import { ActionForm } from "@/app/_forms/ActionForm";
import { MIN_PASSWORD_LENGTH } from "@/application/account/credentials";
import { Field } from "@/ui/Field";
import { Page } from "@/ui/Page";
import { PasswordField } from "@/ui/PasswordField";
import { TextLink } from "@/ui/TextLink";
import { signUp } from "../actions";
import { GoogleSignIn } from "../GoogleSignIn";

export const metadata = { title: "Crear cuenta · Reverso" };

export default function SignUpPage() {
  return (
    <Page eyebrow="Reverso" title="Crea tu cuenta">
      <p className="text-text-muted">Tu cuaderno de entrenos, siempre contigo.</p>
      <GoogleSignIn />
      <ActionForm action={signUp} submitLabel="Crear cuenta">
        <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
        <PasswordField
          label="Contraseña"
          name="password"
          autoComplete="new-password"
          hint={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres.`}
          required
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={128}
        />
      </ActionForm>
      <TextLink href="/entrar">Ya tengo cuenta</TextLink>
    </Page>
  );
}
