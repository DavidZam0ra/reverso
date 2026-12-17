import { useState, type FormEvent } from "react";
import type { RecordPayload } from "@/application/sync/record-payloads";
import { nameKey } from "@/domain/shared/name-key";
import type { RecordingTemplate, SportFamily } from "@/domain/sports/sport-family";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { SelectField } from "@/ui/SelectField";

export type CustomSportPayload = RecordPayload<"custom_sports">;

const FAMILY_OPTIONS: readonly { value: SportFamily; label: string }[] = [
  { value: "running", label: "Carrera" },
  { value: "water", label: "Agua" },
  { value: "cycling", label: "Ciclismo" },
  { value: "strength", label: "Fuerza" },
  { value: "combat", label: "Combate" },
  { value: "racket", label: "Raqueta" },
  { value: "team", label: "Equipo" },
  { value: "mind_body", label: "Cuerpo y mente" },
  { value: "mountain", label: "Montaña" },
  { value: "other", label: "Otro" },
];

const TEMPLATE_OPTIONS: readonly { value: RecordingTemplate; label: string }[] = [
  { value: "basic", label: "Duración y notas" },
  { value: "endurance", label: "Distancia, tiempo y series" },
  { value: "strength", label: "Ejercicios con peso" },
  { value: "blocks", label: "Bloques o asaltos" },
];

interface CustomSportFormProps {
  initial: CustomSportPayload;
  /** The names that are already in the list. */
  takenNames: readonly string[];
  onSave: (sport: CustomSportPayload) => void;
  onCancel: () => void;
  /** Undefined while it is not created. */
  onRemove?: () => void;
}

/** A sport that is not in the catalog. Its family gives the colour; its template, what is asked when recording. */
export function CustomSportForm({ initial, takenNames, onSave, onCancel, onRemove }: CustomSportFormProps) {
  const [sport, setSport] = useState(initial);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = sport.name.trim();
    if (!name) return setError("Ponle un nombre.");
    if (takenNames.some((taken) => nameKey(taken) === nameKey(name))) return setError("Ese deporte ya está en la lista.");
    onSave({ ...sport, name });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-lg">
      <Field
        label="Nombre"
        name="sport-name"
        required
        maxLength={80}
        autoComplete="off"
        value={sport.name}
        onChange={(event) => setSport({ ...sport, name: event.target.value })}
      />
      <SelectField
        label="Qué quieres apuntar"
        name="sport-template"
        value={sport.template}
        onChange={(event) => setSport({ ...sport, template: event.target.value as RecordingTemplate })}
        options={TEMPLATE_OPTIONS}
      />
      <SelectField
        label="Tipo (le da el color)"
        name="sport-family"
        value={sport.family}
        onChange={(event) => setSport({ ...sport, family: event.target.value as SportFamily })}
        options={FAMILY_OPTIONS}
      />
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
      <Button type="submit" block>
        Guardar deporte
      </Button>
      <Button variant="secondary" block onClick={onCancel}>
        Cancelar
      </Button>
      {onRemove ? (
        <>
          <Button variant="danger" block onClick={onRemove}>
            Quitar deporte
          </Button>
          <p className="text-body-sm text-text-muted">Los entrenos que ya tienes con él se quedan como están.</p>
        </>
      ) : null}
    </form>
  );
}
