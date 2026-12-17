import { ButtonLink } from "@/ui/Button";
import { Page } from "@/ui/Page";

export default function NotFoundPage() {
  return (
    <Page eyebrow="Error 404" title="Esta página no existe">
      <ButtonLink href="/">Ir al inicio</ButtonLink>
    </Page>
  );
}
