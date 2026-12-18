"use client";

import { useState } from "react";
import { goalPayloadSchema, type RecordPayload } from "@/application/sync/record-payloads";
import type { CalendarData } from "@/domain/calendar/calendar";
import type { Goal } from "@/domain/goals/goal";
import { goalProgress, goalStanding, sortGoals, type GoalProgress, type StandingReason } from "@/domain/goals/goal-progress";
import { calculatePace } from "@/domain/metrics/pace";
import { formatDuration } from "@/domain/metrics/duration";
import type { LocalDate } from "@/domain/shared/local-date";
import { Badge } from "@/ui/Badge";
import { BottomSheet } from "@/ui/BottomSheet";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Checkbox } from "@/ui/Checkbox";
import { ProgressBar } from "@/ui/ProgressBar";
import { EmptyState } from "@/ui/states";
import { FAMILY_STYLE } from "@/ui/sport-family-styles";
import { useLocalEdits } from "../perfil/useLocalEdits";
import { formatDistance, formatLongDay, formatPaceOf, formatShortDay } from "../_training/format";
import { SportBook, type SportOption } from "../_training/sports";
import { GoalForm } from "./GoalForm";

type GoalPayload = RecordPayload<"goals">;

interface GoalsViewProps {
  accountId: string;
  today: LocalDate;
  data: CalendarData;
  sports: readonly SportOption[];
}

const DAY_MS = 86_400_000;
const daysUntil = (from: LocalDate, to: LocalDate) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
const withoutId = ({ id: _id, milestones, ...payload }: Goal): GoalPayload => ({ ...payload, milestones: [...milestones] });

export function GoalsView({ accountId, today, data, sports: options }: GoalsViewProps) {
  const sports = new SportBook(options, data.customSports);
  const { edits, message, save } = useLocalEdits(accountId, "goals");
  /** The goal being written: undefined when closed, null for a new one. */
  const [editing, setEditing] = useState<Goal | null | undefined>(undefined);

  const written = Object.entries(edits).flatMap(([id, { op, payload }]): Goal[] => {
    const goal = goalPayloadSchema.safeParse(payload);
    return op === "upsert" && goal.success ? [{ id, ...goal.data }] : [];
  });
  const goals = sortGoals([
    ...data.goals.filter(({ id }) => !(id in edits)),
    ...written,
  ]);

  /** There is one main goal: choosing another makes the old one secondary. */
  async function saveGoal(id: string, goal: GoalPayload) {
    setEditing(undefined);
    const demoted = goal.priority === "main" ? goals.filter((other) => other.id !== id && other.priority === "main") : [];
    for (const other of demoted) await save(other.id, { op: "upsert", payload: { ...withoutId(other), priority: "secondary" } });
    await save(id, { op: "upsert", payload: goal });
  }

  async function removeGoal(id: string) {
    setEditing(undefined);
    await save(id, { op: "delete", payload: {} });
  }

  return (
    <div className="flex flex-col gap-lg">
      <p role="alert" className="text-danger empty:hidden">
        {message}
      </p>
      {goals.length === 0 ? (
        <EmptyState
          title="Aún no tienes objetivos"
          description="Apunta tu próxima competición o meta. Verás cuánto llevas del camino."
          action={<Button onClick={() => setEditing(null)}>Crear objetivo</Button>}
        />
      ) : (
        <>
          <div className="grid items-start gap-lg lg:grid-cols-2">
            {goals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                sport={sports.get(goal.sportId)}
                data={data}
                today={today}
                onEdit={() => setEditing(goal)}
                onMilestone={(index, isAchieved) =>
                  void saveGoal(goal.id, {
                    ...withoutId(goal),
                    milestones: goal.milestones.map((milestone, position) => (position === index ? { ...milestone, isAchieved } : milestone)),
                  })
                }
              />
            ))}
          </div>
          <Button variant="secondary" onClick={() => setEditing(null)}>
            Crear otro objetivo
          </Button>
        </>
      )}
      <BottomSheet title={editing ? "Editar objetivo" : "Nuevo objetivo"} isOpen={editing !== undefined} onClose={() => setEditing(undefined)}>
        {editing === undefined ? null : (
          <GoalForm
            key={editing?.id ?? "new"}
            goal={editing}
            today={today}
            sports={sports}
            isFirst={goals.every(({ status }) => status !== "active")}
            onSave={(goal) => void saveGoal(editing?.id ?? crypto.randomUUID(), goal)}
            onRemove={editing ? () => void removeGoal(editing.id) : undefined}
          />
        )}
      </BottomSheet>
    </div>
  );
}

const STANDING: Record<"on_track" | "behind" | "ahead", { label: string; tone: "solid" | "accent" | "warn" }> = {
  ahead: { label: "Por encima", tone: "solid" },
  on_track: { label: "En línea", tone: "accent" },
  behind: { label: "Por debajo", tone: "warn" },
};

const RESULT_LABEL = { achieved: "Conseguido", missed: "No conseguido", archived: "Archivado" } as const;

interface GoalCardProps {
  goal: Goal;
  sport: SportOption;
  data: CalendarData;
  today: LocalDate;
  onEdit: () => void;
  onMilestone: (index: number, isAchieved: boolean) => void;
}

function GoalCard({ goal, sport, data, today, onEdit, onMilestone }: GoalCardProps) {
  const progress = goalProgress(goal, data, today);
  const { standing, reasons } = goalStanding(goal, progress, data, today);
  const isActive = goal.status === "active";
  const left = daysUntil(today, goal.eventDate);
  const targetPace = calculatePace(goal.distanceM, goal.targetTimeS, "km");
  const target = [
    goal.distanceM === null ? null : formatDistance(goal.distanceM, sport.family),
    goal.targetTimeS === null ? null : `en ${formatDuration(goal.targetTimeS)}`,
    targetPace && sport.template === "endurance" ? `(${formatPaceOf(targetPace.seconds, sport.family)})` : null,
  ].filter(Boolean);

  return (
    <Card title={goal.name}>
      <div className="flex flex-wrap items-center gap-sm">
        <span className={`text-label-eyebrow uppercase ${FAMILY_STYLE[sport.family].text}`}>{sport.name}</span>
        {goal.priority === "main" && isActive ? <Badge tone="solid">Principal</Badge> : null}
        {isActive && standing !== "unknown" ? <Badge tone={STANDING[standing].tone}>{STANDING[standing].label}</Badge> : null}
        {goal.status !== "active" ? <Badge tone="accent">{RESULT_LABEL[goal.status]}</Badge> : null}
      </div>
      <p className="first-letter:uppercase">
        {formatLongDay(goal.eventDate)}
        {isActive && left >= 0 ? <span className="text-text-muted"> · {left === 0 ? "hoy" : left === 1 ? "mañana" : `faltan ${left} días`}</span> : null}
      </p>
      {target.length > 0 ? <p className="num text-mono-md">{target.join(" ")}</p> : null}
      {goal.resultTimeS !== null ? <p className="num text-mono-md">Resultado: {formatDuration(goal.resultTimeS)}</p> : null}

      {progress.percent === null ? (
        <p className="text-body-sm text-text-muted">
          Para ver cuánto llevas, planifica sesiones en el calendario y elige este objetivo en cada una.
        </p>
      ) : (
        <div className="flex flex-col gap-xs">
          <div className="flex items-baseline justify-between">
            <span className="text-body-sm text-text-muted">Camino recorrido</span>
            <span className="num text-mono-lg">{progress.percent} %</span>
          </div>
          <ProgressBar label={`Camino recorrido de ${goal.name}`} percent={progress.percent} />
          <p className="text-body-sm text-text-muted">{explainProgress(progress)}</p>
        </div>
      )}
      {isActive && reasons.length > 0 ? (
        <ul className="flex flex-col gap-xs text-body-sm">
          {reasons.map((reason, index) => (
            <li key={index}>{explainReason(reason, sport)}</li>
          ))}
        </ul>
      ) : null}
      {goal.milestones.length > 0 ? (
        <fieldset className="flex flex-col">
          <legend className="text-title-sm">Hitos</legend>
          {goal.milestones.map((milestone, index) => (
            <Checkbox key={index} checked={milestone.isAchieved} onChange={(event) => onMilestone(index, event.target.checked)}>
              {milestone.description}
              {milestone.dueDate ? <span className="text-text-muted"> · {formatShortDay(milestone.dueDate)}</span> : null}
            </Checkbox>
          ))}
        </fieldset>
      ) : null}
      <Button variant="secondary" onClick={onEdit} aria-label={`Editar ${goal.name}`}>
        Editar
      </Button>
    </Card>
  );
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;

/** The sum behind the percentage, so it is never a magic number. */
function explainProgress({ done, partial, missed, excused, pending }: GoalProgress): string {
  const parts = [
    count(done, "sesión hecha", "sesiones hechas"),
    partial > 0 ? `${count(partial, "en parte o cambiada", "en parte o cambiadas")} (valen la mitad)` : null,
    missed > 0 ? count(missed, "no hecha", "no hechas") : null,
    count(pending, "por hacer", "por hacer"),
  ].filter(Boolean);
  const away = excused > 0 ? ` ${count(excused, "no cuenta", "no cuentan")} por días fuera o de descanso.` : "";
  return `Del plan de este objetivo: ${parts.join(", ")}.${away} Entrenar de más no suma.`;
}

function explainReason(reason: StandingReason, { family }: SportOption): string {
  switch (reason.kind) {
    case "milestone_missed":
      return `El hito «${reason.description}» era para el ${formatShortDay(reason.dueDate)} y no está marcado.`;
    case "milestones_met":
      return reason.count === 1 ? "Has cumplido 1 hito." : `Has cumplido ${reason.count} hitos.`;
    case "plan_done":
      return `Llevas hecho el ${reason.percent} % de lo que tocaba hasta hoy.`;
    case "pace": {
      const [pace, target] = [formatPaceOf(reason.paceSPerKm, family), formatPaceOf(reason.targetPaceSPerKm, family)];
      return reason.paceSPerKm <= reason.targetPaceSPerKm
        ? `El ${formatShortDay(reason.date)} ya fuiste a ${pace}, el ritmo del objetivo es ${target}.`
        : `Tu mejor ritmo reciente en una tirada larga es ${pace}; el del objetivo, ${target}.`;
    }
  }
}
