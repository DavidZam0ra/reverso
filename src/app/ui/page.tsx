import { notFound } from "next/navigation";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Chip } from "@/ui/Chip";
import { Nav } from "@/ui/Nav";
import { ScreenHeader } from "@/ui/ScreenHeader";
import { Tile } from "@/ui/Tile";
import styles from "./showcase.module.css";

/** Component showcase, only in development. */
export default function UiShowcasePage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className={styles.page}>
      <ScreenHeader eyebrow="Componentes" title="Pista" />
      <Card title="Chips">
        <div className={styles.row}>
          <Chip label="RUN" family="running" variant="done" />
          <Chip label="SWIM" family="water" variant="planned" />
          <Chip label="BIKE" family="cycling" variant="changed" />
          <Chip label="GYM" family="strength" variant="missed" />
          <Chip label="BOXEO" family="combat" variant="done" />
          <Chip label="PÁDEL" family="racket" variant="done" />
          <Chip label="FÚTBOL" family="team" variant="done" />
          <Chip label="YOGA" family="mind_body" variant="done" />
          <Chip label="GOLF" family="mountain" variant="done" />
        </div>
      </Card>
      <div className={styles.tiles}>
        <Tile value="12" label="Sesiones" />
        <Tile value="86%" label="Plan cumplido" />
        <Tile value="4'46&quot;" label="Media 1000" />
      </div>
      <Card title="Badges">
        <div className={styles.row}>
          <Badge tone="solid">Cumplida</Badge>
          <Badge tone="accent">En línea</Badge>
          <Badge tone="warn">Por debajo</Badge>
        </div>
      </Card>
      <Card title="Botones">
        <div className={styles.row}>
          <Button>Guardar</Button>
          <Button variant="secondary">Cancelar</Button>
          <Button variant="danger">Borrar cuenta</Button>
        </div>
      </Card>
      <Nav />
    </main>
  );
}
