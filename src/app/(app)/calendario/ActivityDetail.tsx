import type { ReactNode } from "react";
import type { Activity, StrengthSet } from "@/domain/activities/activity";
import { type PreviousSets, previousSetsOf, weightChange } from "@/domain/activities/strength-progress";
import type { StrengthExercise } from "@/domain/activities/strength-exercise";
import type { PlannedSession } from "@/domain/calendar/calendar";
import { formatDuration } from "@/domain/metrics/duration";
import { calculatePace } from "@/domain/metrics/pace";
import { summarizeSplits } from "@/domain/metrics/splits";
import { Tile } from "@/ui/Tile";
import { describeActivityBlock, describeSet, formatDistance, formatNumber, formatPaceOf, formatShortDay, formatSpeed } from "../_training/format";
import { SplitsChart } from "./SplitsChart";
import type { SportOption } from "../_training/sports";

interface ActivityDetailProps {
  activity: Activity;
  plan: PlannedSession | null;
  sport: SportOption;
  exercises: readonly StrengthExercise[];
  /** The others, to see the progress since the last time. */
  activities: readonly Activity[];
  /** Buttons to change it. */
  children: ReactNode;
}

/** The target of the series in the same place of the plan; of the whole workout when the plan has no series. */
function targetPaceOf(plan: PlannedSession | null, index: number): number | null {
  if (!plan) return null;
  return plan.blocks.length > 0 ? (plan.blocks[index]?.paceSPerKm ?? null) : plan.targetPaceSPerKm;
}

function tilesOf(activity: Activity, { family, extraFields }: SportOption): { label: string; value: string }[] {
  const { distanceM, durationS, elevationGainM, avgHr, maxHr, rpe, feeling, extra } = activity;
  const pace = calculatePace(distanceM, durationS, "km");
  const speed = pace && (family === "cycling" ? formatSpeed(pace.seconds) : formatPaceOf(pace.seconds, family));
  return [
    { label: "Distancia", value: distanceM === null ? null : formatDistance(distanceM, family) },
    { label: "Tiempo", value: durationS === null ? null : formatDuration(durationS) },
    { label: family === "cycling" ? "Velocidad" : "Ritmo", value: speed },
    { label: "Desnivel", value: elevationGainM === null ? null : `${formatNumber(Math.round(elevationGainM))} m` },
    { label: "Pulso medio", value: avgHr === null ? null : String(avgHr) },
    { label: "Pulso máximo", value: maxHr === null ? null : String(maxHr) },
    { label: "Esfuerzo", value: rpe === null ? null : `${rpe}/10` },
    { label: "Sensaciones", value: feeling === null ? null : `${feeling}/10` },
    ...extraFields.map(({ key, label }) => {
      const value = extra[key];
      return { label, value: typeof value === "number" ? String(value) : value ? "Sí" : null };
    }),
  ].flatMap(({ label, value }) => (value ? [{ label, value }] : []));
}

/** What was really done, with its splits or its sets. */
export function ActivityDetail({ activity, plan, sport, exercises, activities, children }: ActivityDetailProps) {
  const tiles = tilesOf(activity, sport);
  return (
    <section aria-label="Hecho" className="flex flex-col gap-md">
      {tiles.length > 0 ? (
        <div className="grid grid-cols-2 gap-sm">
          {tiles.map(({ label, value }) => (
            <Tile key={label} label={label} value={value} />
          ))}
        </div>
      ) : null}
      {activity.blocks.map((block, index) => {
        const target = targetPaceOf(plan, index);
        return summarizeSplits(block.reps, target) ? (
          <SplitsChart key={index} block={block} family={sport.family} targetPaceSPerKm={target} />
        ) : (
          <p key={index} className="num text-mono-sm break-words">
            {describeActivityBlock(block)}
          </p>
        );
      })}
      <StrengthSets activity={activity} exercises={exercises} activities={activities} />
      {activity.notes ? <p className="break-words whitespace-pre-line text-text-muted">{activity.notes}</p> : null}
      {children}
    </section>
  );
}

function StrengthSets({ activity, exercises, activities }: Pick<ActivityDetailProps, "activity" | "exercises" | "activities">) {
  const byExercise = Map.groupBy(activity.sets, ({ exerciseId }) => exerciseId);
  return [...byExercise].map(([exerciseId, done]) => (
    <div key={exerciseId} className="flex flex-col gap-xs">
      <h3 className="text-title-sm">{exercises.find(({ id }) => id === exerciseId)?.name ?? "Ejercicio"}</h3>
      <Progress sets={done} previous={previousSetsOf(exerciseId, activity.localDate, activities)} />
      <ol className="num flex flex-col gap-xs text-mono-sm">
        {done.map((set, index) => (
          <li key={index} className="flex flex-wrap gap-x-md">
            <span className="text-text-muted">{index + 1}</span>
            <span>{describeSet(set)}</span>
            {set.rpe === null ? null : <span className="text-text-muted">esf. {formatNumber(set.rpe)}</span>}
            {set.restS === null ? null : <span className="text-text-muted">desc. {formatDuration(set.restS)}</span>}
          </li>
        ))}
      </ol>
    </div>
  ));
}

function Progress({ sets, previous }: { sets: readonly StrengthSet[]; previous: PreviousSets | null }) {
  const change = previous && weightChange(sets, previous.sets);
  if (!previous || change === null) return null;
  const day = formatShortDay(previous.date);
  return (
    <p className="text-body-sm text-text-muted">
      {change === 0 ? `Mismo peso que el ${day}` : `${change > 0 ? "+" : "−"}${formatNumber(Math.abs(change))} kg que el ${day}`}
    </p>
  );
}
