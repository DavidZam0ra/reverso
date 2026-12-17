"use client";

import { useState, type FormEvent } from "react";
import type { RecordPayload } from "@/application/sync/record-payloads";
import type { PlannedSession } from "@/domain/calendar/calendar";
import type { LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Disclosure } from "@/ui/Disclosure";
import { Field } from "@/ui/Field";
import { SelectField } from "@/ui/SelectField";
import { TextArea } from "@/ui/TextArea";
import { BlocksEditor } from "./BlocksEditor";
import { DraftError, emptyDraft, readDraft, toDraft, type SessionDraft } from "./session-draft";
import type { SportBook, SportOption } from "./sports";

interface SessionFormProps {
  /** Null to plan a new one. */
  session: PlannedSession | null;
  day: LocalDate;
  sports: SportBook;
  onSave: (payload: RecordPayload<"planned_sessions">) => void;
}

const toOption = ({ id, name }: SportOption) => ({ value: id, label: name });

function hasDetail({ title, distance, duration, pace, notes, blocks }: SessionDraft): boolean {
  return [title, distance, duration, pace, notes].some(Boolean) || blocks.length > 0;
}

export function SessionForm({ session, day, sports, onSave }: SessionFormProps) {
  const [initial] = useState<SessionDraft>(() =>
    session
      ? toDraft(session, sports.get(session.sportId).family)
      : emptyDraft(day, sports.mine[0]?.id ?? ""),
  );
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const { family } = sports.get(draft.sportId);
  const isWater = family === "water";
  const set = (change: Partial<SessionDraft>) => setDraft((current) => ({ ...current, ...change }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      onSave(readDraft(draft, family, session));
    } catch (problem) {
      if (!(problem instanceof DraftError)) throw problem;
      setError(problem.message);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-lg">
      <SelectField
        label="Deporte"
        name="sport"
        required
        placeholder="Elige un deporte"
        value={draft.sportId}
        onChange={(event) => set({ sportId: event.target.value })}
        featured={{ label: "Mis deportes", options: sports.mine.map(toOption), othersLabel: "Otros" }}
        options={sports.all.filter(({ isMine }) => !isMine).map(toOption)}
      />
      <Field label="Día" name="day" type="date" required value={draft.localDate} onChange={(event) => set({ localDate: event.target.value })} />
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
