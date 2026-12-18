import { useState } from "react";
import type { ReadNote } from "@/client/capture/read-note";
import type { StrengthExercise } from "@/domain/activities/strength-exercise";
import type { CalendarData } from "@/domain/calendar/calendar";
import { formatDuration } from "@/domain/metrics/duration";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { FAMILY_STYLE } from "@/ui/sport-family-styles";
import { ActivityForm } from "./ActivityForm";
import type { Commit } from "./calendar-commits";
import { type CaptureItem, dayOf, itemEdits, sportIdOf, toCaptureItems, withSport } from "./capture-items";
import { describeActivityBlock, describeBlock, describeSet, formatDistance, formatLongDay, REASON_LABEL } from "../_training/format";
import { SessionForm } from "./SessionForm";
import { describePlan } from "./SessionSummary";
import type { SportBook, SportOption } from "../_training/sports";
import { SportSelect } from "../_training/SportSelect";

interface ReviewData {
  data: CalendarData;
  sports: SportBook;
  exercises: readonly StrengthExercise[];
}

interface CaptureReviewProps extends ReviewData {
  note: ReadNote;
  timeZone: string;
  onSave: (commit: Commit) => void;
  onDiscard: () => void;
  onRewrite: () => void;
}

const KIND_LABEL: Record<CaptureItem["kind"], string> = { done: "Hecho", planned: "Para planificar", missed: "No hecho" };

/** "Lo que he entendido": nothing is saved until the user says so, and everything can be corrected. */
export function CaptureReview(props: CaptureReviewProps) {
  const { note, timeZone, data, sports, exercises, onSave, onDiscard, onRewrite } = props;
  const [items, setItems] = useState<readonly CaptureItem[]>(() =>
    toCaptureItems(note.sessions, { data, exercises, timeZone, source: note.isVoice ? "voice" : "text" }),
  );
  const [editing, setEditing] = useState<number | null>(null);

  function replace(index: number, next: CaptureItem) {
    setItems(items.map((item, position) => (position === index ? next : item)));
    setEditing(null);
  }

  const edited = editing === null ? undefined : items[editing];
  if (edited && editing !== null) {
    return <ItemForm data={data} sports={sports} exercises={exercises} item={edited} onChange={(next) => replace(editing, next)} />;
  }

  const [first] = items;
  const isReady = items.every((item) => sportIdOf(item) !== "");
  return (
    <div className="flex flex-col gap-lg">
      <blockquote className="border-l-2 border-border-strong pl-md break-words whitespace-pre-line text-text-muted">{note.text}</blockquote>
      {first ? (
        <>
          <h3 className="text-title-sm">Lo que he entendido</h3>
          <ul className="flex flex-col gap-md">
            {items.map((item, index) => (
              <li key={index} className="flex flex-col gap-md rounded-seg border border-border-strong p-md">
                <ItemSummary item={item} sports={sports} exercises={exercises} />
                {sportIdOf(item) === "" ? (
                  <SportSelect sports={sports} value="" onChange={(sportId) => replace(index, withSport(item, sportId, data))} />
                ) : null}
                <div className="grid grid-cols-2 gap-sm">
                  <Button variant="secondary" onClick={() => setEditing(index)}>
                    Corregir
                  </Button>
                  <Button variant="secondary" onClick={() => setItems(items.filter((_, position) => position !== index))}>
                    Quitar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {isReady ? null : <p className="text-warn">Falta decir el deporte.</p>}
          <Button
            block
            disabled={!isReady}
            onClick={() => onSave({ edits: items.flatMap((item) => itemEdits(item, data)), day: dayOf(first) })}
          >
            {items.length === 1 ? "Guardar" : `Guardar ${items.length} sesiones`}
          </Button>
        </>
      ) : (
        <p>No he encontrado ningún entreno en la nota. Prueba a contarlo de otra forma.</p>
      )}
      <div className="grid grid-cols-2 gap-sm">
        <Button variant="secondary" onClick={onRewrite}>
          Cambiar la nota
        </Button>
        <Button variant="secondary" onClick={onDiscard}>
          Descartar
        </Button>
      </div>
    </div>
  );
}

function ItemForm({ item, data, sports, exercises, onChange }: ReviewData & { item: CaptureItem; onChange: (item: CaptureItem) => void }) {
  if (item.kind !== "done") {
    const { plan } = item;
    return (
      <SessionForm
        session={plan}
        day={plan.localDate}
        sports={sports}
        goals={data.goals}
        onSave={(payload) => onChange({ ...item, plan: { ...payload, id: plan.id } })}
      />
    );
  }
  const { id, ...base } = item.activity;
  return (
    <ActivityForm
      base={base}
      data={data}
      sports={sports}
      exercises={[...exercises, ...item.created]}
      onSave={(payload, created) => {
        const isUsed = (exercise: StrengthExercise) => payload.sets.some(({ exerciseId }) => exerciseId === exercise.id);
        onChange({ kind: "done", activity: { ...payload, id }, created: [...item.created.filter(isUsed), ...created] });
      }}
    />
  );
}

function ItemSummary({ item, sports, exercises }: { item: CaptureItem; sports: SportBook; exercises: readonly StrengthExercise[] }) {
  const sportId = sportIdOf(item);
  const sport = sports.get(sportId);
  const { title, numbers, notes } = item.kind === "done" ? describeDone(item, sport, exercises) : describePlanned(item, sport);
  return (
    <div className="flex flex-col gap-xs">
      <div className="flex items-start justify-between gap-md">
        <p className={`text-label-eyebrow uppercase ${FAMILY_STYLE[sport.family].text}`}>{sportId ? sport.name : "¿Qué deporte?"}</p>
        <Badge tone={item.kind === "done" ? "solid" : "accent"}>{KIND_LABEL[item.kind]}</Badge>
      </div>
      <p className="text-body-sm text-text-muted first-letter:uppercase">{formatLongDay(dayOf(item))}</p>
      {title ? <p className="font-bold break-words">{title}</p> : null}
      {numbers.filter(Boolean).map((line, index) => (
        <p key={index} className="num text-mono-sm break-words">
          {line}
        </p>
      ))}
      {notes ? <p className="break-words text-text-muted">{notes}</p> : null}
    </div>
  );
}

const join = (parts: readonly (string | null)[]) => parts.filter(Boolean).join(" · ");

function describeDone(
  { activity, created }: Extract<CaptureItem, { kind: "done" }>,
  { family }: SportOption,
  exercises: readonly StrengthExercise[],
) {
  const { title, notes, distanceM, durationS, elevationGainM, avgHr, rpe, feeling, blocks, sets } = activity;
  const nameOf = (id: string) => [...created, ...exercises].find((exercise) => exercise.id === id)?.name ?? "Ejercicio";
  return {
    title,
    notes,
    numbers: [
      join([
        distanceM === null ? null : formatDistance(distanceM, family),
        durationS === null ? null : formatDuration(durationS),
        elevationGainM === null ? null : `${Math.round(elevationGainM)} m de desnivel`,
        avgHr === null ? null : `${avgHr} ppm`,
      ]),
      ...blocks.map((block) => {
        const times = block.reps.map((rep) => rep.durationS);
        const list = times.map((time) => (time === null ? "-" : formatDuration(time))).join(" ");
        return join([describeActivityBlock(block), new Set(times).size > 1 ? list : null]);
      }),
      ...[...Map.groupBy(sets, ({ exerciseId }) => exerciseId)].map(([id, done]) => `${nameOf(id)}: ${done.map(describeSet).join(", ")}`),
      join([rpe === null ? null : `Esfuerzo ${rpe}/10`, feeling === null ? null : `Sensaciones ${feeling}/10`]),
    ],
  };
}

function describePlanned({ kind, plan }: Extract<CaptureItem, { kind: "planned" | "missed" }>, { family }: SportOption) {
  const reason = plan.outcomeReasonCategory && REASON_LABEL[plan.outcomeReasonCategory];
  return {
    title: plan.title,
    notes: kind === "missed" ? join([reason, plan.outcomeReason]) : plan.notes,
    numbers: [describePlan(plan, family), ...plan.blocks.map((block) => describeBlock(block, family))],
  };
}
