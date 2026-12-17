import { redirect } from "next/navigation";
import { ButtonLink } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { HOME_PATH } from "./_auth/routes";
import { getUser } from "./_auth/session";

export default async function HomePage() {
  if (await getUser()) redirect(HOME_PATH);
  return (
    <Page eyebrow="Plan y realidad" title="Reverso">
      <p className="text-text-muted">Tu cuaderno de entrenamiento: lo que planeas, lo que haces y cómo vas.</p>
      <ButtonLink href="/registro" block>
        Crear una cuenta
      </ButtonLink>
      <ButtonLink href="/entrar" variant="secondary" block>
        Entrar
      </ButtonLink>
    </Page>
  );
}
