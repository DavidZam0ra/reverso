"use client";

import { useState, type FormEvent } from "react";
import { periodPayloadSchema, type RecordPayload } from "@/application/sync/record-payloads";
import { PERIOD_KINDS, type PeriodKind, type TimeAway } from "@/domain/calendar/calendar";
import type { LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { SelectField } from "@/ui/SelectField";
import { PERIOD_LABEL } from "../_training/format";

interface PeriodFormProps {
  period: TimeAway | null;
  day: LocalDate;
  onSave: (payload: RecordPayload<"calendar_periods">) => void;
  onRemove: () => void;
}

export function PeriodForm({ period, day, onSave, onRemove }: PeriodFormProps) {
  const [start, setStart] = useState<string>(period?.startDate ?? day);
  const [end, setEnd] = useState<string>(period?.endDate ?? day);
  const [kind, setKind] = useState<PeriodKind>(period?.kind ?? "travel");
  const [label, setLabel] = useState(period?.label ?? "");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = periodPayloadSchema.safeParse({ startDate: start, endDate: end, kind, label });
    if (payload.success) onSave(payload.data);
    else setError("El último día no puede ser anterior al primero.");
  }

  function changeStart(value: string) {
    setStart(value);
    if (value > end) setEnd(value);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-lg">
      <SelectField
        label="Tipo"
        name="period-kind"
        value={kind}
        onChange={(event) => setKind(event.target.value as PeriodKind)}
        options={PERIOD_KINDS.map((value) => ({ value, label: PERIOD_LABEL[value] }))}
      />
      <Field
        label="Nombre (opcional)"
        name="period-label"
        placeholder="Madrid, Camino de Santiago…"
        maxLength={80}
        autoComplete="off"
        value={label}
        onChange={(event) => setLabel(event.target.value)}
      />
      <div className="grid grid-cols-2 gap-sm">
        <Field label="Primer día" name="period-start" type="date" required value={start} onChange={(event) => changeStart(event.target.value)} />
        <Field label="Último día" name="period-end" type="date" required min={start} value={end} onChange={(event) => setEnd(event.target.value)} />
      </div>
      <p className="text-body-sm text-text-muted">Lo que no hagas estos días no cuenta en contra.</p>
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
      <Button type="submit" block>
        Guardar
      </Button>
      {period ? (
        <Button variant="danger" block onClick={onRemove}>
          Borrar
        </Button>
      ) : null}
    </form>
  );
}
