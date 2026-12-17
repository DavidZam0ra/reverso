"use client";

import { Button } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { ErrorState } from "@/ui/states";

/** Next.js logs the cause on the server; here the person only needs a way out. */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Page eyebrow="Reverso" title="Algo ha fallado">
      <ErrorState
        title="No hemos podido cargar esta pantalla"
        description="Comprueba la conexión y vuelve a intentarlo."
        action={<Button onClick={() => retry()}>Reintentar</Button>}
      />
    </Page>
  );
}
