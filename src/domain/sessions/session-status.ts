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

/** A planned session, an activity, or both when they are linked. Callers leave out deleted records. */
export type PlanAndReality =
  | { readonly planned: PlannedSessionFacts; readonly activity?: ActivityFacts | null }
  | { readonly planned?: null; readonly activity: ActivityFacts };

/**
 * Derives the status of a session (docs/modelo-datos.md §3). `today` is the user's calendar day.
 * A session planned for today without an activity is still `planned`: the day is not over.
 */
export function deriveSessionStatus(
  { planned, activity }: PlanAndReality,
  today: LocalDate,
): SessionStatus {
  if (!planned) return "extra";
  if (planned.outcomeOverride) return planned.outcomeOverride;
  if (activity) return deviatesFromPlan(planned, activity) ? "modified" : "done";
  return planned.localDate < today ? "missed" : "planned";
}

/** Only compares what both sides know: missing detail is never a deviation. */
function deviatesFromPlan(planned: PlannedSessionFacts, activity: ActivityFacts): boolean {
  return (
    planned.localDate !== activity.localDate ||
    planned.sportId !== activity.sportId ||
    hasDifferentReps(planned.targetReps, activity.reps) ||
    hasDifferentDistance(planned.targetDistanceM, activity.distanceM)
  );
}

function hasDifferentReps(target: number | null | undefined, actual: number | null | undefined) {
  return isPositive(target) && isPositive(actual) && target !== actual;
}

function hasDifferentDistance(target: number | null | undefined, actual: number | null | undefined) {
  if (!isPositive(target) || !isPositive(actual)) return false;
  return Math.abs(actual - target) / target > DISTANCE_DEVIATION_TOLERANCE;
}
