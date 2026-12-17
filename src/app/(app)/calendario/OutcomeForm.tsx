"use client";

import { useState } from "react";
import { OUTCOME_REASONS, type OutcomeReason, type PlannedSession } from "@/domain/calendar/calendar";
import { OUTCOME_OVERRIDES, type OutcomeOverride } from "@/domain/sessions/session-status";
import { Button } from "@/ui/Button";
import { SelectField } from "@/ui/SelectField";
import { TextArea } from "@/ui/TextArea";
import { REASON_LABEL, STATUS_LABEL } from "../_training/format";

type Outcome = Pick<PlannedSession, "outcomeOverride" | "outcomeReason" | "outcomeReasonCategory">;

interface OutcomeFormProps {
  session: PlannedSession;
  /** Something was recorded for it, so it is not simply missed. */
  isDone: boolean;
  onSave: (outcome: Outcome) => void;
}

const AUTOMATIC = "auto";

/** How the session ended and why. One tap on a reason is enough. */
export function OutcomeForm({ session, isDone, onSave }: OutcomeFormProps) {
  const [override, setOverride] = useState<OutcomeOverride | null>(session.outcomeOverride ?? (isDone ? null : "missed"));
  const [text, setText] = useState(session.outcomeReason ?? "");
  const save = (category: OutcomeReason | null) =>
    onSave({ outcomeOverride: override, outcomeReason: text.trim() || null, outcomeReasonCategory: category });

  return (
    <div className="flex flex-col gap-lg">
      <SelectField
        label="Estado"
        name="outcome"
        value={override ?? AUTOMATIC}
        onChange={(event) => setOverride(OUTCOME_OVERRIDES.find((value) => value === event.target.value) ?? null)}
        options={[
          { value: AUTOMATIC, label: "Automático, según lo registrado" },
          ...OUTCOME_OVERRIDES.map((value) => ({ value, label: STATUS_LABEL[value] })),
        ]}
      />
      <TextArea
        label="Qué pasó (opcional)"
        name="outcome-reason"
        rows={2}
        maxLength={500}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div role="group" aria-label="Motivo" className="flex flex-col gap-sm">
        <p className="text-body-sm text-text-muted">Toca un motivo para guardar:</p>
        <div className="grid grid-cols-2 gap-sm">
          {OUTCOME_REASONS.map((reason) => (
            <Button key={reason} variant="secondary" aria-pressed={session.outcomeReasonCategory === reason} onClick={() => save(reason)}>
              {REASON_LABEL[reason]}
            </Button>
          ))}
        </div>
      </div>
      <Button block onClick={() => save(null)}>
        Guardar sin motivo
      </Button>
    </div>
  );
}
