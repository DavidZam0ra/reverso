import type { LocalDate } from "../shared/local-date";
import { type Exemptions, isExemptDay } from "./exempt-days";
import type { SessionStatus } from "./session-status";

/** What a partial or modified session is worth next to a done one. */
export const INCOMPLETE_MATCH_VALUE = 0.5;

export interface SessionOutcome {
  /** The planned day, or the day of the activity when the session is extra. */
  readonly localDate: LocalDate;
  readonly status: SessionStatus;
}

/** The counts explain where the ratio comes from, so the UI never shows a magic number. */
export interface PlanCompliance {
  readonly done: number;
  readonly partial: number;
  readonly modified: number;
  /** Missed sessions that count against the plan. */
  readonly missed: number;
  /** Sessions missed on days away or rest days. They do not count. */
  readonly excused: number;
  /** From 0 to 1, or null when no session counts yet. */
  readonly ratio: number | null;
}

/** Compliance of the sessions already resolved. Pending and extra sessions are left out. */
export function calculatePlanCompliance(
  sessions: readonly SessionOutcome[],
  exemptions: Exemptions,
): PlanCompliance {
  const countOf = (status: SessionStatus) =>
    sessions.filter((session) => session.status === status).length;

  const done = countOf("done");
  const partial = countOf("partial");
  const modified = countOf("modified");
  const excused = sessions.filter(
    (session) => session.status === "missed" && isExemptDay(session.localDate, exemptions),
  ).length;
  const missed = countOf("missed") - excused;

  const total = done + partial + modified + missed;
  const value = done + (partial + modified) * INCOMPLETE_MATCH_VALUE;
  const ratio = total === 0 ? null : value / total;
  return { done, partial, modified, missed, excused, ratio };
}
