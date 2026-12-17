"use client";

import { useState, type FormEvent } from "react";
import type { RecordPayload } from "@/application/sync/record-payloads";
import { matchPlan, openPlansOf } from "@/domain/activities/plan-link";
import { previousSetsOf } from "@/domain/activities/strength-progress";
import type { StrengthExercise } from "@/domain/activities/strength-exercise";
import type { CalendarData, PlannedSession } from "@/domain/calendar/calendar";
import type { LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { Disclosure } from "@/ui/Disclosure";
import { Field } from "@/ui/Field";
import { SelectField } from "@/ui/SelectField";
import { TextArea } from "@/ui/TextArea";
import {
  changeSport,
  hasActivityDetail,
  readActivityDraft,
  toActivityDraft,
  type ActivityBase,
  type ActivityDraft,
} from "./activity-draft";
import { describePreviousSets } from "../_training/format";
import { DraftError } from "./session-draft";
import { SplitsEditor } from "./SplitsEditor";
import { SportSelect } from "../_training/SportSelect";
import type { SportBook } from "../_training/sports";
import { StrengthEditor } from "./StrengthEditor";

interface ActivityFormProps {
  base: ActivityBase;
  /** Undefined to record a new one. */
  id?: string;
  data: CalendarData;
  sports: SportBook;
  exercises: readonly StrengthExercise[];
  /** `created` are exercises made in this form, which have to be saved first. */
  onSave: (payload: RecordPayload<"activities">, created: readonly StrengthExercise[]) => void | Promise<void>;
}

const NO_PLAN = "none";
const SCORES = Array.from({ length: 10 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }));
const NO_SCORE = { value: "", label: "Sin indicar" };

const labelOfPlan = (plan: PlannedSession, sports: SportBook) =>
  [sports.get(plan.sportId).name, plan.title].filter(Boolean).join(" · ");

/** Records what was really done. Only the sport and the day are needed. */
export function ActivityForm({ base, id, data, sports, exercises, onSave }: ActivityFormProps) {
  const [initial] = useState(() => toActivityDraft(base, sports.get(base.sportId).family));
  const [draft, setDraft] = useState(initial);
  const [created, setCreated] = useState<readonly StrengthExercise[]>([]);
  // Until the user chooses, a new activity goes with the plan of that day and sport.
  const [chosenPlan, setChosenPlan] = useState<string | null | undefined>(id || base.plannedSessionId ? base.plannedSessionId : undefined);
  const [error, setError] = useState("");

  const sport = sports.get(draft.sportId);
  const { template, family } = sport;
  const day = draft.localDate as LocalDate;
  const set = (change: Partial<ActivityDraft>) => setDraft((current) => ({ ...current, ...change }));

  const openPlans = openPlansOf(day, data, id);
  const linked = data.sessions.find((plan) => plan.id === chosenPlan);
  const plans = linked && !openPlans.includes(linked) ? [linked, ...openPlans] : openPlans;
  const planId = chosenPlan === undefined ? (matchPlan({ localDate: day, sportId: draft.sportId }, data)?.id ?? null) : chosenPlan;

  const isEndurance = template === "endurance";
  const showsDistance = isEndurance || draft.distance !== "";
  const showsClimb = (isEndurance && family !== "water") || draft.elevation !== "";
  const showsSeries = isEndurance || template === "blocks" || draft.blocks.length > 0;
  const showsSets = template === "strength" || draft.exercises.length > 0;
  const showsHeartRate = isEndurance || template === "blocks" || draft.avgHr !== "" || draft.maxHr !== "";

  const textField = (
    key: "title" | "distance" | "duration" | "elevation" | "avgHr" | "maxHr",
    label: string,
    props: { placeholder?: string; maxLength?: number; inputMode?: "decimal" | "numeric" } = {},
  ) => (
    <Field
      label={label}
      name={`activity-${key}`}
      autoComplete="off"
      maxLength={12}
      {...props}
      value={draft[key]}
      onChange={(event) => set({ [key]: event.target.value })}
    />
  );
  const scoreField = (key: "rpe" | "feeling", label: string) => (
    <SelectField
      label={label}
      name={`activity-${key}`}
      value={draft[key]}
      onChange={(event) => set({ [key]: event.target.value })}
      options={[NO_SCORE, ...SCORES]}
    />
  );

  function createExercise(name: string): string {
    const exercise = { id: crypto.randomUUID(), name };
    setCreated((current) => [...current, exercise]);
    return exercise.id;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const payload = readActivityDraft(draft, sport, base, planId);
      void onSave(payload, created.filter((exercise) => payload.sets.some(({ exerciseId }) => exerciseId === exercise.id)));
    } catch (problem) {
      if (!(problem instanceof DraftError)) throw problem;
      setError(problem.message);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-lg">
      <SportSelect
        sports={sports}
        value={draft.sportId}
        onChange={(sportId) => setDraft(changeSport(draft, sportId, family, sports.get(sportId).family))}
      />
      <Field label="Día" name="day" type="date" required value={draft.localDate} onChange={(event) => set({ localDate: event.target.value })} />
      {plans.length > 0 ? (
        <SelectField
          label="Del plan"
          name="plan"
          value={planId ?? NO_PLAN}
          onChange={(event) => setChosenPlan(event.target.value === NO_PLAN ? null : event.target.value)}
          options={[...plans.map((plan) => ({ value: plan.id, label: labelOfPlan(plan, sports) })), { value: NO_PLAN, label: "Sin plan" }]}
        />
      ) : null}
      <Disclosure label="Añadir detalle" isOpen={hasActivityDetail(initial)}>
        {textField("title", "Qué hiciste", { placeholder: "Rodaje suave, pierna, partido…", maxLength: 120 })}
        <div className="grid grid-cols-2 gap-sm">
          {showsDistance ? textField("distance", family === "water" ? "Distancia (m)" : "Distancia (km)", { inputMode: "decimal" }) : null}
          {textField("duration", "Duración (min)", { placeholder: "45 o 1:20:00" })}
          {showsClimb ? textField("elevation", "Desnivel (m)", { inputMode: "numeric" }) : null}
        </div>
        {sport.extraFields.map(({ key, type, label }) =>
          type === "bool" ? (
            <Checkbox key={key} checked={draft.extra[key] === true} onChange={(event) => set({ extra: { ...draft.extra, [key]: event.target.checked } })}>
              {label}
            </Checkbox>
          ) : (
            <Field
              key={key}
              label={label}
              name={`extra-${key}`}
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={String(draft.extra[key] ?? "")}
              onChange={(event) => set({ extra: { ...draft.extra, [key]: event.target.value } })}
            />
          ),
        )}
        {showsSets ? (
          <StrengthEditor
            exercises={draft.exercises}
            catalog={[...exercises, ...created]}
            describePrevious={(exerciseId) => describePreviousSets(previousSetsOf(exerciseId, day, data.activities))}
            onChange={(next) => set({ exercises: next })}
            onCreate={createExercise}
          />
        ) : null}
        {showsSeries ? <SplitsEditor blocks={draft.blocks} template={template} onChange={(blocks) => set({ blocks })} /> : null}
        <div className="grid grid-cols-2 gap-sm">
          {scoreField("rpe", "Esfuerzo (1–10)")}
          {scoreField("feeling", "Sensaciones (1–10)")}
          {showsHeartRate ? textField("avgHr", "Pulso medio", { inputMode: "numeric" }) : null}
          {showsHeartRate ? textField("maxHr", "Pulso máximo", { inputMode: "numeric" }) : null}
        </div>
        <TextArea label="Notas" name="notes" maxLength={2000} value={draft.notes} onChange={(event) => set({ notes: event.target.value })} />
      </Disclosure>
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
      <Button type="submit" block>
        Guardar entreno
      </Button>
    </form>
  );
}
