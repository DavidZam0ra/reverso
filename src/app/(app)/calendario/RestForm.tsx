"use client";

import { useState, type FormEvent } from "react";
import { restRulePayloadSchema, type RecordPayload } from "@/application/sync/record-payloads";
import type { RestDays, RestKind } from "@/domain/calendar/calendar";
import { isoWeekday, type LocalDate, parseLocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { SegmentedControl } from "@/ui/SegmentedControl";
import { REST_LABEL, WEEKDAY_NAMES, WEEKDAYS } from "../_training/format";

interface RestFormProps {
  rest: RestDays | null;
  day: LocalDate;
  onSave: (payload: RecordPayload<"rest_rules">) => void;
  onRemove: () => void;
}

type Repetition = "once" | "weekly";

/** A single day is a rule that starts and ends on it, so both are edited the same way. */
export function RestForm({ rest, day, onSave, onRemove }: RestFormProps) {
  const isWeekly = rest !== null && rest.validFrom !== rest.validTo;
  const [kind, setKind] = useState<RestKind>(rest?.kind ?? "rest");
  const [repetition, setRepetition] = useState<Repetition>(isWeekly ? "weekly" : "once");
  const [weekdays, setWeekdays] = useState<readonly number[]>(rest?.weekdays ?? [isoWeekday(day)]);
  const [from, setFrom] = useState<string>(rest?.validFrom ?? day);
  const [to, setTo] = useState<string>(isWeekly ? (rest.validTo ?? "") : "");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const start = parseLocalDate(from);
    const payload = restRulePayloadSchema.safeParse({
      kind,
      weekdays: repetition === "once" && start ? [isoWeekday(start)] : [...weekdays].sort(),
      validFrom: from,
      validTo: repetition === "once" ? from : to || null,
    });
    if (payload.success) onSave(payload.data);
    else if (weekdays.length === 0) setError("Elige al menos un día de la semana.");
    else setError("El final no puede ser anterior al principio.");
  }

  const toggle = (weekday: number) =>
    setWeekdays((chosen) => (chosen.includes(weekday) ? chosen.filter((other) => other !== weekday) : [...chosen, weekday]));

  return (
    <form onSubmit={submit} className="flex flex-col gap-lg">
      <SegmentedControl
        label="Tipo"
        value={kind}
        onChange={setKind}
        options={[
          { value: "rest", label: REST_LABEL.rest },
          { value: "recovery", label: REST_LABEL.recovery },
        ]}
      />
      <SegmentedControl
        label="Cuándo"
        value={repetition}
        onChange={setRepetition}
        options={[
          { value: "once", label: "Solo un día" },
          { value: "weekly", label: "Cada semana" },
        ]}
      />
      {repetition === "weekly" ? (
        <div role="group" aria-label="Días de la semana" className="grid grid-cols-7 gap-[3px]">
          {WEEKDAYS.map((letter, index) => (
            <button
              key={letter}
              type="button"
              aria-label={WEEKDAY_NAMES[index]}
              aria-pressed={weekdays.includes(index + 1)}
              onClick={() => toggle(index + 1)}
              className="min-h-touch rounded-cell border border-border-control font-bold text-text-muted aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent"
            >
              {letter}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-sm">
        <Field
          label={repetition === "once" ? "Día" : "Desde"}
          name="rest-from"
          type="date"
          required
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        {repetition === "weekly" ? (
          <Field label="Hasta (opcional)" name="rest-to" type="date" min={from} value={to} onChange={(event) => setTo(event.target.value)} />
        ) : null}
      </div>
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
      <Button type="submit" block>
        Guardar
      </Button>
      {rest ? (
        <Button variant="danger" block onClick={onRemove}>
          {isWeekly ? "Borrar todos estos descansos" : "Borrar"}
        </Button>
      ) : null}
    </form>
  );
}
