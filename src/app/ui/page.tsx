import { notFound } from "next/navigation";
import { SPORT_FAMILIES } from "@/domain/sports/sport-family";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Checkbox } from "@/ui/Checkbox";
import { Chip, type ChipVariant } from "@/ui/Chip";
import { Field } from "@/ui/Field";
import { Nav } from "@/ui/Nav";
import { Page } from "@/ui/Page";
import { PasswordField } from "@/ui/PasswordField";
import { ProgressBar } from "@/ui/ProgressBar";
import { EmptyState, ErrorState, Skeleton } from "@/ui/states";
import { SyncPill } from "@/ui/SyncPill";
import { Tile } from "@/ui/Tile";
import { ShowcaseControls } from "./ShowcaseControls";

const CHIP_VARIANTS: readonly ChipVariant[] = ["done", "partial", "planned", "changed", "missed"];

/** Component showcase, only in development. */
export default function UiShowcasePage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="pb-[72px] lg:pb-0 lg:pl-sidebar">
      <Page eyebrow="Componentes" title="Pista" width="app">
        <Card title="Chips por familia y estado">
          {CHIP_VARIANTS.map((variant) => (
            <div key={variant} className="flex flex-wrap gap-sm">
              {SPORT_FAMILIES.map((family) => (
                <Chip key={family} label={family} family={family} variant={variant} />
              ))}
            </div>
          ))}
        </Card>
        <div className="grid grid-cols-3 gap-sm">
          <Tile value="12" label="Sesiones" />
          <Tile value="86%" label="Plan cumplido" tone="accent" />
          <Tile value="6" label="Días de viaje" tone="warn" />
        </div>
        <Card title="Estados">
          <div className="flex flex-wrap gap-sm">
            <Badge tone="solid">Cumplida</Badge>
            <Badge tone="accent">En línea</Badge>
            <Badge tone="accent">En parte</Badge>
            <Badge tone="warn">Un poco por debajo</Badge>
          </div>
          <ProgressBar label="Progreso del objetivo" percent={72} />
          <div className="flex flex-wrap gap-sm">
            <SyncPill isOnline pending={1} />
            <SyncPill isOnline={false} pending={3} />
          </div>
          <div className="travel-hatch flex h-16 items-end rounded-cell border border-border bg-surface p-xs text-label-sm font-bold text-warn">
            Viaje
          </div>
        </Card>
        <Card title="Botones y campos">
          <div className="flex flex-wrap gap-sm">
            <Button>Guardar</Button>
            <Button variant="secondary">Cancelar</Button>
            <Button variant="danger">Borrar cuenta</Button>
          </div>
          <Field label="Email" name="email" type="email" placeholder="tu@email.com" />
          <PasswordField label="Contraseña" name="password" hint="Mínimo 12 caracteres." />
          <Checkbox name="accepted">Acepto la política de privacidad</Checkbox>
        </Card>
        <ShowcaseControls />
        <EmptyState title="Sin entrenos" description="Registra el primero." action={<Button>Registrar</Button>} />
        <ErrorState title="Sin conexión" description="Vuelve a intentarlo." action={<Button>Reintentar</Button>} />
        <Skeleton />
      </Page>
      <Nav />
    </div>
  );
}
