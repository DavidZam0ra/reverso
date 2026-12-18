"use client";

import { useState, type FormEvent } from "react";
import { goalPayloadSchema, type RecordPayload } from "@/application/sync/record-payloads";
import { GOAL_STATUSES, type Goal, type GoalStatus } from "@/domain/goals/goal";
import { formatDuration } from "@/domain/metrics/duration";
import type { LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { Field } from "@/ui/Field";
import { SelectField } from "@/ui/SelectField";
import { DraftError, metersPerUnit, readDuration, readNumber, toText } from "../calendario/session-draft";
import { SportSelect } from "../_training/SportSelect";
import type { SportBook } from "../_training/sports";

type GoalPayload = RecordPayload<"goals">;

interface GoalFormProps {
  /** Null to create one. */
  goal: Goal | null;
  today: LocalDate;
  sports: SportBook;
  /** The first active goal is the main one. */
  isFirst: boolean;
  onSave: (goal: GoalPayload) => void;
  onRemove?: () => void;
}

interface MilestoneDraft {
  readonly description: string;
  readonly dueDate: string;
  readonly isAchieved: boolean;
}

const STATUS_LABEL: Record<GoalStatus, string> = {
  active: "En marcha",
  achieved: "Conseguido",
  missed: "No conseguido",
  archived: "Archivado",
};
const MAX_MILESTONES = 20;
const EMPTY_MILESTONE: MilestoneDraft = { description: "", dueDate: "", isAchieved: false };

/** Only the name, the sport and the date are needed. */
export function GoalForm({ goal, today, sports, isFirst, onSave, onRemove }: GoalFormProps) {
  const family = (sportId: string) => sports.get(sportId).family;
  const [sportId, setSportId] = useState(goal?.sportId ?? sports.mine[0]?.id ?? "");
  const [name, setName] = useState(goal?.name ?? "");
  const [eventDate, setEventDate] = useState<string>(goal?.eventDate ?? "");
  const [startDate, setStartDate] = useState<string>(goal?.startDate ?? today);
  const [distance, setDistance] = useState(goal?.distanceM == null ? "" : toText(goal.distanceM / metersPerUnit(family(goal.sportId))));
  const [targetTime, setTargetTime] = useState(goal?.targetTimeS == null ? "" : formatDuration(goal.targetTimeS));
  const [isMain, setIsMain] = useState(goal ? goal.priority === "main" : isFirst);
  const [status, setStatus] = useState<GoalStatus>(goal?.status ?? "active");
  const [result, setResult] = useState(goal?.resultTimeS == null ? "" : formatDuration(goal.resultTimeS));
  const [milestones, setMilestones] = useState<readonly MilestoneDraft[]>(
    goal?.milestones.map(({ description, dueDate, isAchieved }) => ({ description, dueDate: dueDate ?? "", isAchieved })) ?? [],
  );
  const [error, setError] = useState("");
  const isWater = family(sportId) === "water";

  const editMilestone = (index: number, change: Partial<MilestoneDraft>) =>
    setMilestones(milestones.map((milestone, position) => (position === index ? { ...milestone, ...change } : milestone)));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const distanceValue = readNumber(distance, "Distancia");
      const payload = goalPayloadSchema.safeParse({
        sportId,
        name,
        eventDate,
        startDate: startDate || today,
        distanceM: distanceValue === null ? null : distanceValue * metersPerUnit(family(sportId)),
        targetTimeS: readDuration(targetTime, "Marca objetivo", 60),
        priority: isMain && status === "active" ? "main" : "secondary",
        status,
        resultTimeS: status === "active" ? null : readDuration(result, "Tiempo final", 60),
        milestones: milestones
          .filter(({ description }) => description.trim())
          .map(({ description, dueDate, isAchieved }) => ({ description, dueDate: dueDate || null, isAchieved })),
      });
      if (!payload.success) {
        throw new DraftError(
          startDate > eventDate ? "La preparación tiene que empezar antes de la fecha del objetivo." : "Revisa el nombre, el deporte y las fechas.",
        );
      }
      onSave(payload.data);
    } catch (problem) {
      if (!(problem instanceof DraftError)) throw problem;
      setError(problem.message);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-lg">
      <Field label="Nombre" name="goal-name" required maxLength={120} autoComplete="off" placeholder="10K Valencia" value={name} onChange={(event) => setName(event.target.value)} />
      <SportSelect sports={sports} value={sportId} onChange={setSportId} />
      <div className="grid grid-cols-2 gap-sm">
        <Field label="Fecha" name="goal-date" type="date" required value={eventDate} onChange={(event) => setEventDate(event.target.value)} />
        <Field label="Empiezas a prepararlo" name="goal-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        <Field
          label={isWater ? "Distancia (m)" : "Distancia (km)"}
          name="goal-distance"
          inputMode="decimal"
          autoComplete="off"
          maxLength={12}
          value={distance}
          onChange={(event) => setDistance(event.target.value)}
        />
        <Field
          label="Marca objetivo"
          name="goal-time"
          autoComplete="off"
          maxLength={12}
          placeholder="47:30"
          value={targetTime}
          onChange={(event) => setTargetTime(event.target.value)}
        />
      </div>
      <Checkbox checked={isMain} onChange={(event) => setIsMain(event.target.checked)}>
        Es mi objetivo principal
      </Checkbox>

      <fieldset className="flex flex-col gap-sm">
        <legend className="text-title-sm">Hitos (opcional)</legend>
        <p className="text-body-sm text-text-muted">Metas pequeñas por el camino, como «5 × 1000 a 4:45».</p>
        {milestones.map((milestone, index) => (
          <div key={index} role="group" aria-label={`Hito ${index + 1}`} className="grid grid-cols-[1fr_auto] items-end gap-sm">
            <Field
              label="Qué"
              name={`milestone-${index}`}
              maxLength={300}
              autoComplete="off"
              value={milestone.description}
              onChange={(event) => editMilestone(index, { description: event.target.value })}
            />
            <Field label="Para" name={`milestone-${index}-date`} type="date" value={milestone.dueDate} onChange={(event) => editMilestone(index, { dueDate: event.target.value })} />
          </div>
        ))}
        <div className="grid grid-cols-2 gap-sm">
          <Button variant="secondary" disabled={milestones.length >= MAX_MILESTONES} onClick={() => setMilestones([...milestones, EMPTY_MILESTONE])}>
            Añadir hito
          </Button>
          {milestones.length > 0 ? (
            <Button variant="secondary" onClick={() => setMilestones(milestones.slice(0, -1))}>
              Quitar el último
            </Button>
          ) : null}
        </div>
      </fieldset>

      {goal ? (
        <div className="grid grid-cols-2 gap-sm">
          <SelectField
            label="Estado"
            name="goal-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as GoalStatus)}
            options={GOAL_STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }))}
          />
          {status === "active" ? null : (
            <Field label="Tiempo final" name="goal-result" autoComplete="off" maxLength={12} placeholder="46:58" value={result} onChange={(event) => setResult(event.target.value)} />
          )}
        </div>
      ) : null}
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
      <Button type="submit" block>
        Guardar objetivo
      </Button>
      {onRemove ? (
        <Button variant="danger" block onClick={onRemove}>
          Borrar objetivo
        </Button>
      ) : null}
    </form>
  );
}
