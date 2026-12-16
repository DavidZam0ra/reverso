import { ScreenHeader } from "@/ui/ScreenHeader";
import styles from "./offline.module.css";

export const metadata = { title: "Sin conexión · Reverso" };

export default function OfflinePage() {
  return (
    <main className={styles.page}>
      <ScreenHeader eyebrow="Sin conexión" title="Estás fuera de cobertura" />
      <p className={styles.text}>
        Esta pantalla no estaba guardada en el móvil. Lo que registres se guarda aquí y se sube solo cuando vuelva la
        conexión.
      </p>
    </main>
  );
}
