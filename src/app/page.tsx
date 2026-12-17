import Link from "next/link";
import { redirect } from "next/navigation";
import { Page } from "@/ui/Page";
import { HOME_PATH } from "./_auth/routes";
import { getUser } from "./_auth/session";

export default async function HomePage() {
  if (await getUser()) redirect(HOME_PATH);
  return (
    <Page title="Reverso">
      <p>Tu cuaderno de entrenamiento: lo que planeas, lo que haces y cómo vas.</p>
      <Link href="/registro">Crear una cuenta</Link>
      <Link href="/entrar">Entrar</Link>
    </Page>
  );
}
