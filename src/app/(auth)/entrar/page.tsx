import Link from "next/link";
import { ActionForm } from "@/app/_forms/ActionForm";
import { Field } from "@/ui/Field";
import { Page } from "@/ui/Page";
import { signIn } from "../actions";

export const metadata = { title: "Entrar · Reverso" };

export default async function SignInPage({ searchParams }: PageProps<"/entrar">) {
  const { confirmado, restablecida } = await searchParams;
  return (
    <Page eyebrow="Reverso" title="Entrar">
      {confirmado ? <p role="status">Email confirmado. Ya puedes entrar.</p> : null}
      {restablecida ? <p role="status">Contraseña cambiada. Entra con la nueva.</p> : null}
      <ActionForm action={signIn} submitLabel="Entrar">
        <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
        <Field label="Contraseña" name="password" type="password" autoComplete="current-password" required maxLength={128} />
      </ActionForm>
      <Link href="/recuperar">He olvidado la contraseña</Link>
      <Link href="/registro">Crear una cuenta</Link>
    </Page>
  );
}
