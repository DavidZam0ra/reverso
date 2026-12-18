"use client";

import { useState, type ChangeEvent } from "react";
import { pickNewWorkouts, toActivity, type WorkoutKey } from "@/domain/activities/imported-workout";
import { stableId } from "@/client/offline/stable-id";
import { saveChanges } from "@/client/offline/sync";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { FileButton } from "@/ui/FileButton";
import { ProgressBar } from "@/ui/ProgressBar";
import { SportSelect } from "../../_training/SportSelect";
import { SportBook, type SportOption } from "../../_training/sports";

interface HistoryImportProps {
  accountId: string;
  sports: readonly SportOption[];
  timeZone: string;
  known: readonly WorkoutKey[];
}

type Found = { fresh: NonNullable<ReturnType<typeof toActivity>>[]; repeated: number; unreadable: number };

type Step =
  | { kind: "choose"; message: string }
  | { kind: "reading"; read: number; total: number }
  | { kind: "found"; found: Found }
  | { kind: "saving"; saved: number; total: number }
  | { kind: "done"; saved: number };

/** Saved in groups, so the phone shows how it goes and the outbox does not get one huge write. */
const GROUP = 100;

const plural = (count: number, one: string, many: string) => `${count.toLocaleString("es-ES")} ${count === 1 ? one : many}`;

/** Reads the export of a watch account on the device and saves the workouts that are new. */
export function HistoryImport({ accountId, sports: options, timeZone, known }: HistoryImportProps) {
  const sports = new SportBook(options);
  const [step, setStep] = useState<Step>({ kind: "choose", message: "" });
  const [fallbackSport, setFallbackSport] = useState(sports.mine[0]?.id ?? "");

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setStep({ kind: "reading", read: 0, total: 0 });
    try {
      const { readHistory } = await import("@/infrastructure/activity-files/read-history");
      const { workouts, unreadable } = await readHistory(file, ({ read: done, total }) => setStep({ kind: "reading", read: done, total }));
      const activities = workouts.flatMap((workout) => toActivity(workout, { timezone: timeZone, sports: sports.all }) ?? []);
      const { fresh, repeated } = pickNewWorkouts(activities, known);
      setStep({ kind: "found", found: { fresh: fresh.sort((a, b) => (a.localDate < b.localDate ? -1 : 1)), repeated, unreadable } });
    } catch {
      setStep({ kind: "choose", message: "No hemos podido abrir ese archivo. Tiene que ser un .zip." });
    }
  }

  async function save({ fresh }: Found) {
    setStep({ kind: "saving", saved: 0, total: fresh.length });
    try {
      for (let start = 0; start < fresh.length; start += GROUP) {
        const group = fresh.slice(start, start + GROUP);
        const changes = await Promise.all(
          group.map(async (activity) => ({
            accountId,
            entity: "activities" as const,
            op: "upsert" as const,
            // The same file gives the same id: importing it twice changes nothing.
            recordId: activity.externalId ? await stableId(accountId, activity.externalId) : crypto.randomUUID(),
            payload: { ...activity, sportId: activity.sportId || fallbackSport },
          })),
        );
        await saveChanges(changes);
        setStep({ kind: "saving", saved: start + group.length, total: fresh.length });
      }
      setStep({ kind: "done", saved: fresh.length });
    } catch {
      setStep({ kind: "choose", message: "Este dispositivo no ha podido guardar los entrenos. Prueba otra vez." });
    }
  }

  if (step.kind === "reading" || step.kind === "saving") {
    const [done, total] = step.kind === "reading" ? [step.read, step.total] : [step.saved, step.total];
    const label = step.kind === "reading" ? "Leyendo archivos" : "Guardando entrenos";
    return (
      <Card title={`${label}…`}>
        <ProgressBar label={label} percent={total === 0 ? 0 : (done / total) * 100} />
        <p className="num text-mono-sm text-text-muted">
          {done.toLocaleString("es-ES")} de {total.toLocaleString("es-ES")}
        </p>
        <p className="text-body-sm text-text-muted">No cierres esta pantalla hasta que termine.</p>
      </Card>
    );
  }

  if (step.kind === "done") {
    return (
      <Card title="Historial importado">
        <p role="status">{plural(step.saved, "entreno guardado", "entrenos guardados")}. Ya los tienes en el calendario y en los reportes.</p>
        <p className="text-body-sm text-text-muted">Si estás sin cobertura, se subirán solos cuando vuelva.</p>
      </Card>
    );
  }

  if (step.kind === "found") {
    const { fresh, repeated, unreadable } = step.found;
    const withoutSport = fresh.filter(({ sportId }) => !sportId).length;
    return (
      <Card title="Lo que hay en el archivo">
        <ul className="flex flex-col gap-xs">
          <li>{plural(fresh.length, "entreno nuevo", "entrenos nuevos")}</li>
          {repeated > 0 ? <li className="text-text-muted">{plural(repeated, "ya estaba y no se repite", "ya estaban y no se repiten")}</li> : null}
          {unreadable > 0 ? <li className="text-text-muted">{plural(unreadable, "archivo no se ha podido leer", "archivos no se han podido leer")}</li> : null}
        </ul>
        {withoutSport > 0 ? (
          <>
            <p className="text-body-sm text-text-muted">
              {plural(withoutSport, "no dice de qué deporte es", "no dicen de qué deporte son")}. Elige uno para ellos; luego puedes cambiarlo en cada entreno.
            </p>
            <SportSelect sports={sports} value={fallbackSport} onChange={setFallbackSport} />
          </>
        ) : null}
        {fresh.length > 0 ? (
          <Button block disabled={withoutSport > 0 && !fallbackSport} onClick={() => void save(step.found)}>
            Importar {plural(fresh.length, "entreno", "entrenos")}
          </Button>
        ) : (
          <p>No hay nada nuevo que importar.</p>
        )}
        <Button variant="secondary" block onClick={() => setStep({ kind: "choose", message: "" })}>
          Elegir otro archivo
        </Button>
      </Card>
    );
  }

  return (
    <Card title="Trae tus entrenos de antes">
      <ol className="flex list-decimal flex-col gap-xs pl-lg">
        <li>Pide a la web de tu reloj la exportación de todos tus datos. En Garmin Connect: Cuenta, Privacidad, Exportar datos.</li>
        <li>Cuando te llegue el correo, descarga el archivo .zip.</li>
        <li>Súbelo aquí. También vale un .zip con tus archivos .fit, .gpx o .tcx.</li>
      </ol>
      <p className="text-body-sm text-text-muted">
        El archivo se lee en este dispositivo: solo se guardan los entrenos, no el resto de datos del zip. Los que ya tengas no se repiten.
      </p>
      <FileButton label="Subir el .zip" accept=".zip,application/zip" onChange={(event) => void read(event)} />
      <p role="alert" className="text-danger empty:hidden">
        {step.message}
      </p>
    </Card>
  );
}
