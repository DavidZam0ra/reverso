import { ActionForm } from "@/app/_forms/ActionForm";
import { Field } from "@/ui/Field";
import { Page } from "@/ui/Page";
import { PasswordField } from "@/ui/PasswordField";
import { TextLink } from "@/ui/TextLink";
import { signIn } from "../actions";
import { GoogleSignIn } from "../GoogleSignIn";

export const metadata = { title: "Entrar · Reverso" };

export default async function SignInPage({ searchParams }: PageProps<"/entrar">) {
  const { confirmado, restablecida, borrada, google } = await searchParams;
  return (
    <Page eyebrow="Reverso" title="Entrar">
      {confirmado ? <p role="status" className="text-accent">Email confirmado. Ya puedes entrar.</p> : null}
      {restablecida ? <p role="status" className="text-accent">Contraseña cambiada. Entra con la nueva.</p> : null}
      {borrada ? <p role="status" className="text-accent">Cuenta borrada, con todos sus datos.</p> : null}
      {google ? <p role="alert" className="text-danger">No has entrado con Google. Vuelve a intentarlo.</p> : null}
      <GoogleSignIn />
      <ActionForm action={signIn} submitLabel="Entrar">
        <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
        <PasswordField label="Contraseña" name="password" autoComplete="current-password" required maxLength={128} />
      </ActionForm>
      <TextLink href="/recuperar">He olvidado la contraseña</TextLink>
      <TextLink href="/registro">Crear una cuenta</TextLink>
    </Page>
  );
}
