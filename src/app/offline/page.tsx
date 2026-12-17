import { Page } from "@/ui/Page";

export const metadata = { title: "Sin conexión · Reverso" };

export default function OfflinePage() {
  return (
    <Page eyebrow="Sin conexión" title="Estás fuera de cobertura">
      <p className="text-text-muted">
        Esta pantalla no estaba guardada en el móvil. Lo que registres se guarda aquí y se sube solo cuando vuelva la
        conexión.
      </p>
    </Page>
  );
}
