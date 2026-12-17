import type { LocalDate } from "../shared/local-date";
import { isPositive } from "../shared/measurement";

export const SESSION_STATUSES = ["done", "modified", "missed", "planned", "extra"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** The statuses a user can force on a planned session (`planned_sessions.outcome_override`). */
export const OUTCOME_OVERRIDES = ["done", "modified", "missed"] as const;
export type OutcomeOverride = (typeof OUTCOME_OVERRIDES)[number];

/**
 * How far the real distance can be from the target, up or down, before the session counts as
 * modified. Provisional: docs/modelo-datos.md leaves it as "±X %", pending David's decision.
 */
export const DISTANCE_DEVIATION_TOLERANCE = 0.1;

export interface PlannedSessionFacts {
  readonly localDate: LocalDate;
  readonly sportId: string;
  readonly targetDistanceM?: number | null;
  /** Total repetitions of the planned structure. */
  readonly targetReps?: number | null;
  readonly outcomeOverride?: OutcomeOverride | null;
}

export interface ActivityFacts {
  readonly localDate: LocalDate;
  readonly sportId: string;
  readonly distanceM?: number | null;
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
  return deviatesFromPlan(planned, activities) ? "modified" : "done";
}

/** Only compares what both sides know: missing detail is never a deviation. */
function deviatesFromPlan(
  planned: PlannedSessionFacts,
  activities: readonly ActivityFacts[],
): boolean {
  return (
    activities.some((activity) => activity.localDate !== planned.localDate) ||
    activities.some((activity) => activity.sportId !== planned.sportId) ||
    hasDifferentReps(planned.targetReps, sumIfKnown(activities.map(({ reps }) => reps))) ||
    hasDifferentDistance(
      planned.targetDistanceM,
      sumIfKnown(activities.map(({ distanceM }) => distanceM)),
    )
  );
}

/** Null when any part is unknown: a partial sum would look like a shorter workout. */
function sumIfKnown(parts: readonly (number | null | undefined)[]): number | null {
  return parts.every(isPositive) ? parts.reduce((sum, part) => sum + part, 0) : null;
}

function hasDifferentReps(target: number | null | undefined, actual: number | null | undefined) {
  return isPositive(target) && isPositive(actual) && target !== actual;
}

function hasDifferentDistance(target: number | null | undefined, actual: number | null | undefined) {
  if (!isPositive(target) || !isPositive(actual)) return false;
  return Math.abs(actual - target) / target > DISTANCE_DEVIATION_TOLERANCE;
}
