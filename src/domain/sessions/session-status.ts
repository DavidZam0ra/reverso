import type { LocalDate } from "../shared/local-date";
import { isPositive } from "../shared/measurement";

/** `partial`: the user did clearly less than planned. Neither done nor missed, and never a reproach. */
export const SESSION_STATUSES = ["done", "partial", "modified", "missed", "planned", "extra"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** The statuses a user can force on a planned session (`planned_sessions.outcome_override`). */
export const OUTCOME_OVERRIDES = ["done", "partial", "modified", "missed"] as const;
export type OutcomeOverride = (typeof OUTCOME_OVERRIDES)[number];

/** How far the real distance or duration can be from the target, up or down, and still match the plan. */
export const DEVIATION_TOLERANCE = 0.1;

export interface PlannedSessionFacts {
  readonly localDate: LocalDate;
  readonly sportId: string;
  readonly targetDistanceM?: number | null;
  /** Only compared when there is no target distance. */
  readonly targetDurationS?: number | null;
  /** Total repetitions of the planned structure. */
  readonly targetReps?: number | null;
  readonly outcomeOverride?: OutcomeOverride | null;
}

export interface ActivityFacts {
  readonly localDate: LocalDate;
  readonly sportId: string;
  readonly distanceM?: number | null;
  readonly durationS?: number | null;
  /** Total repetitions recorded. Leave it out when they are unknown. */
  readonly reps?: number | null;
}

/**
 * A planned session with the activities linked to it (several when the watch split the workout),
 * or activities without a plan. Callers leave out deleted records.
 */
export type PlanAndReality =
  | { readonly planned: PlannedSessionFacts; readonly activities: readonly ActivityFacts[] }
  | {
      readonly planned: null;
      readonly activities: readonly [ActivityFacts, ...ActivityFacts[]];
    };

/**
 * Derives the status of a session (docs/modelo-datos.md §3). `today` is the user's calendar day.
 * A session planned for today without an activity is still `planned`: the day is not over.
 */
export function deriveSessionStatus(
  { planned, activities }: PlanAndReality,
  today: LocalDate,
): SessionStatus {
  if (!planned) return "extra";
  if (planned.outcomeOverride) return planned.outcomeOverride;
  if (activities.length === 0) return planned.localDate < today ? "missed" : "planned";
  return compareWithPlan(planned, activities);
}

/** The order matters: doing less wins over another day, but not over another sport. */
function compareWithPlan(
  planned: PlannedSessionFacts,
  activities: readonly ActivityFacts[],
): "done" | "partial" | "modified" {
  if (activities.some(({ sportId }) => sportId !== planned.sportId)) return "modified";

  const amounts = [compareReps(planned, activities), compareVolume(planned, activities)];
  if (amounts.includes("less")) return "partial";

  const isOnAnotherDay = activities.some(({ localDate }) => localDate !== planned.localDate);
  return isOnAnotherDay || amounts.includes("more") ? "modified" : "done";
}

type AmountComparison = "less" | "same" | "more" | "unknown";

/** Adds up only the parts with repetitions: an easy jog after the intervals has none to record. */
function compareReps(planned: PlannedSessionFacts, activities: readonly ActivityFacts[]) {
  const knownReps = activities.map(({ reps }) => reps).filter(isPositive);
  return compareAmount(planned.targetReps, sum(knownReps), 0);
}

/** Distance rules when the plan has one, even if the activity lacks it; duration never replaces it. */
function compareVolume(planned: PlannedSessionFacts, activities: readonly ActivityFacts[]) {
  const [target, parts] = isPositive(planned.targetDistanceM)
    ? [planned.targetDistanceM, activities.map(({ distanceM }) => distanceM)]
    : [planned.targetDurationS, activities.map(({ durationS }) => durationS)];
  return compareAmount(target, sumIfKnown(parts), DEVIATION_TOLERANCE);
}

/** Only compares what both sides know: missing detail is never a deviation. */
function compareAmount(
  target: number | null | undefined,
  actual: number | null,
  tolerance: number,
): AmountComparison {
  if (!isPositive(target) || !isPositive(actual)) return "unknown";
  const deviation = (actual - target) / target;
  if (Math.abs(deviation) <= tolerance) return "same";
  return deviation < 0 ? "less" : "more";
}

/** Null when any part is unknown: a partial sum would look like a shorter workout. */
function sumIfKnown(parts: readonly (number | null | undefined)[]): number | null {
  return parts.every(isPositive) ? sum(parts) : null;
}

function sum(amounts: readonly number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0);
}
