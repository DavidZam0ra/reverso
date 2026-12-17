"use client";

import { useState, type FormEvent } from "react";
import { addDays, parseLocalDate, type LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { formatShortDay } from "../_training/format";

const DAYS_PER_WEEK = 7;

/** Choosing the day instead of dragging: it works the same with a finger, a keyboard or a screen reader. */
export function MoveForm({ day, onMove }: { day: LocalDate; onMove: (day: LocalDate) => void }) {
  const [target, setTarget] = useState<string>(day);
  const shortcuts = [addDays(day, 1), addDays(day, 2), addDays(day, DAYS_PER_WEEK)];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseLocalDate(target);
    if (parsed) onMove(parsed);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-lg">
      <div role="group" aria-label="Días cercanos" className="grid grid-cols-3 gap-sm">
        {shortcuts.map((shortcut) => (
          <Button key={shortcut} variant="secondary" onClick={() => onMove(shortcut)}>
            {formatShortDay(shortcut)}
          </Button>
        ))}
      </div>
      <Field label="Otro día" name="target-day" type="date" required value={target} onChange={(event) => setTarget(event.target.value)} />
      <Button type="submit" block disabled={target === day}>
        Mover
      </Button>
    </form>
  );
}
