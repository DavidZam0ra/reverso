"use client";

import { useState, type FormEvent } from "react";
import type { RecordPayload } from "@/application/sync/record-payloads";
import type { PlannedSession } from "@/domain/calendar/calendar";
import type { Goal } from "@/domain/goals/goal";
import { goalFor } from "@/domain/goals/goal-progress";
import type { LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Disclosure } from "@/ui/Disclosure";
import { Field } from "@/ui/Field";
import { SelectField } from "@/ui/SelectField";
import { TextArea } from "@/ui/TextArea";
import { BlocksEditor } from "./BlocksEditor";
import { DraftError, emptyDraft, readDraft, toDraft, type SessionDraft } from "./session-draft";
import { SportSelect } from "../_training/SportSelect";
import type { SportBook } from "../_training/sports";

interface SessionFormProps {
  /** Null to plan a new one. */
  session: PlannedSession | null;
  day: LocalDate;
  sports: SportBook;
  /** To say which goal the session prepares. */
  goals: readonly Goal[];
  onSave: (payload: RecordPayload<"planned_sessions">) => void;
}

const NO_GOAL = "none";

function hasDetail({ title, distance, duration, pace, notes, blocks }: SessionDraft): boolean {
  return [title, distance, duration, pace, notes].some(Boolean) || blocks.length > 0;
}

export function SessionForm({ session, day, sports, goals, onSave }: SessionFormProps) {
  const [initial] = useState<SessionDraft>(() =>
    session
      ? toDraft(session, sports.get(session.sportId).family)
      : emptyDraft(day, sports.mine[0]?.id ?? ""),
  );
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  // Until the user chooses, a new session goes to the goal of its sport and day.
  const [chosenGoal, setChosenGoal] = useState<string | null | undefined>(session ? session.goalId : undefined);
  const goalId = chosenGoal === undefined ? (goalFor(goals, draft.sportId, draft.localDate as LocalDate)?.id ?? null) : chosenGoal;
  const goalOptions = goals.filter(({ id, status }) => status === "active" || id === goalId);
  const { family } = sports.get(draft.sportId);
  const isWater = family === "water";
  const set = (change: Partial<SessionDraft>) => setDraft((current) => ({ ...current, ...change }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      onSave({ ...readDraft(draft, family, session), goalId });
    } catch (problem) {
      if (!(problem instanceof DraftError)) throw problem;
      setError(problem.message);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-lg">
      <SportSelect sports={sports} value={draft.sportId} onChange={(sportId) => set({ sportId })} />
      <Field label="Día" name="day" type="date" required value={draft.localDate} onChange={(event) => set({ localDate: event.target.value })} />
      {goalOptions.length > 0 ? (
        <SelectField
          label="Para el objetivo"
          name="goal"
          value={goalId ?? NO_GOAL}
          onChange={(event) => setChosenGoal(event.target.value === NO_GOAL ? null : event.target.value)}
          options={[...goalOptions.map(({ id, name }) => ({ value: id, label: name })), { value: NO_GOAL, label: "Ninguno" }]}
        />
      ) : null}
      <Disclosure label="Añadir detalle" isOpen={hasDetail(initial)}>
        <Field
          label="Qué toca"
          name="title"
          placeholder="Rodaje suave, técnica, pierna…"
          maxLength={120}
          autoComplete="off"
          value={draft.title}
          onChange={(event) => set({ title: event.target.value })}
        />
        <div className="grid grid-cols-2 gap-sm">
          <Field
            label={isWater ? "Distancia (m)" : "Distancia (km)"}
            name="distance"
            inputMode="decimal"
            autoComplete="off"
            maxLength={12}
            value={draft.distance}
            onChange={(event) => set({ distance: event.target.value })}
          />
          <Field
            label="Duración (min)"
            name="duration"
            autoComplete="off"
            maxLength={12}
            placeholder="45 o 1:20:00"
            value={draft.duration}
            onChange={(event) => set({ duration: event.target.value })}
          />
        </div>
        <Field
          label={isWater ? "Ritmo por 100 m" : "Ritmo por km"}
          name="pace"
          autoComplete="off"
          maxLength={8}
          placeholder={isWater ? "1:40" : "5:20"}
          value={draft.pace}
          onChange={(event) => set({ pace: event.target.value })}
        />
        <BlocksEditor blocks={draft.blocks} isWater={isWater} onChange={(blocks) => set({ blocks })} />
        <TextArea label="Notas" name="notes" maxLength={2000} value={draft.notes} onChange={(event) => set({ notes: event.target.value })} />
      </Disclosure>
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
      <Button type="submit" block>
        {session ? "Guardar cambios" : "Añadir al calendario"}
      </Button>
    </form>
  );
}
