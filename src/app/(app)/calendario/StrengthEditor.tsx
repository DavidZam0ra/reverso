import { useState } from "react";
import type { StrengthExercise } from "@/domain/activities/strength-exercise";
import { Button } from "@/ui/Button";
import { Disclosure } from "@/ui/Disclosure";
import { Field } from "@/ui/Field";
import { SelectField } from "@/ui/SelectField";
import { EMPTY_SET, type ExerciseDraft, type SetDraft } from "./activity-draft";

interface StrengthEditorProps {
  exercises: readonly ExerciseDraft[];
  catalog: readonly StrengthExercise[];
  /** What was done the last time, such as "5 dic: 8 × 60 kg". Null the first time. */
  describePrevious: (exerciseId: string) => string | null;
  onChange: (exercises: readonly ExerciseDraft[]) => void;
  /** Adds an exercise of the user's own and returns its id. */
  onCreate: (name: string) => string;
}

const MAX_SETS_PER_EXERCISE = 20;

const MORE_FIELDS: readonly { key: keyof SetDraft; label: string; placeholder: string }[] = [
  { key: "rpe", label: "Esfuerzo", placeholder: "8" },
  { key: "rest", label: "Descanso (s)", placeholder: "90" },
  { key: "duration", label: "Tiempo (s)", placeholder: "40" },
];

export function StrengthEditor({ exercises, catalog, describePrevious, onChange, onCreate }: StrengthEditorProps) {
  const [newName, setNewName] = useState("");
  const replace = (index: number, exercise: ExerciseDraft) =>
    onChange(exercises.map((current, position) => (position === index ? exercise : current)));
  const add = (exerciseId: string) => onChange([...exercises, { exerciseId, sets: [EMPTY_SET] }]);

  function create() {
    const name = newName.trim();
    if (!name) return;
    const known = catalog.find((exercise) => exercise.name.localeCompare(name, "es", { sensitivity: "base" }) === 0);
    add(known?.id ?? onCreate(name));
    setNewName("");
  }

  return (
    <div className="flex flex-col gap-md">
      {exercises.map((exercise, index) => (
        <ExerciseSets
          // The order is the identity: the same exercise can be done twice.
          key={index}
          prefix={`exercise-${index}`}
          name={catalog.find(({ id }) => id === exercise.exerciseId)?.name ?? "Ejercicio"}
          previous={describePrevious(exercise.exerciseId)}
          exercise={exercise}
          onChange={(changed) => replace(index, changed)}
          onRemove={() => onChange(exercises.filter((_, position) => position !== index))}
        />
      ))}
      <SelectField
        label="Añadir ejercicio"
        name="add-exercise"
        placeholder="Elige un ejercicio"
        value=""
        onChange={(event) => add(event.target.value)}
        options={catalog.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <Disclosure label="No está en la lista">
        <Field
          label="Nombre del ejercicio"
          name="new-exercise"
          maxLength={80}
          autoComplete="off"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
        />
        <Button variant="secondary" disabled={!newName.trim()} onClick={create}>
          Crear ejercicio
        </Button>
      </Disclosure>
    </div>
  );
}

interface ExerciseSetsProps {
  prefix: string;
  name: string;
  previous: string | null;
  exercise: ExerciseDraft;
  onChange: (exercise: ExerciseDraft) => void;
  onRemove: () => void;
}

function ExerciseSets({ prefix, name, previous, exercise, onChange, onRemove }: ExerciseSetsProps) {
  const { sets } = exercise;
  const setSets = (next: readonly SetDraft[]) => onChange({ ...exercise, sets: next });
  const edit = (index: number, change: Partial<SetDraft>) =>
    setSets(sets.map((set, position) => (position === index ? { ...set, ...change } : set)));
  const fieldOf = (index: number, key: keyof SetDraft, label: string, placeholder: string) => (
    <Field
      key={key}
      label={label}
      name={`${prefix}-${index}-${key}`}
      inputMode={key === "duration" || key === "rest" ? undefined : "decimal"}
      placeholder={placeholder}
      autoComplete="off"
      maxLength={8}
      value={sets[index]?.[key] ?? ""}
      onChange={(event) => edit(index, { [key]: event.target.value })}
    />
  );

  return (
    <fieldset className="flex flex-col gap-sm rounded-seg border border-border p-md">
      <legend className="px-xs text-title-sm">{name}</legend>
      {previous ? <p className="text-body-sm text-text-muted">La última vez, {previous}</p> : null}
      {sets.map((_, index) => (
        <div key={index} role="group" aria-label={`Serie ${index + 1}`} className="grid grid-cols-[20px_1fr_1fr] items-end gap-sm">
          <span aria-hidden="true" className="num pb-md text-mono-md text-text-muted">
            {index + 1}
          </span>
          {fieldOf(index, "reps", "Repeticiones", "8")}
          {fieldOf(index, "weight", "Peso (kg)", "60")}
        </div>
      ))}
      <div className="grid grid-cols-2 gap-sm">
        <Button
          variant="secondary"
          disabled={sets.length >= MAX_SETS_PER_EXERCISE}
          // Most sets repeat the one before.
          onClick={() => setSets([...sets, sets.at(-1) ?? EMPTY_SET])}
        >
          Otra serie
        </Button>
        <Button variant="secondary" onClick={() => (sets.length > 1 ? setSets(sets.slice(0, -1)) : onRemove())}>
          {sets.length > 1 ? "Quitar última" : "Quitar ejercicio"}
        </Button>
      </div>
      <Disclosure label="Más">
        {sets.map((_, index) => (
          <div key={index} role="group" aria-label={`Más de la serie ${index + 1}`} className="flex flex-col gap-xs">
            <p className="text-body-sm font-bold">Serie {index + 1}</p>
            <div className="grid grid-cols-3 items-end gap-sm">
              {MORE_FIELDS.map(({ key, label, placeholder }) => fieldOf(index, key, label, placeholder))}
            </div>
          </div>
        ))}
      </Disclosure>
    </fieldset>
  );
}
