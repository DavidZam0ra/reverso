import type { CalendarPeriod, RestRule } from "../sessions/exempt-days";
import type { OutcomeOverride } from "../sessions/session-status";
import type { LocalDate } from "../shared/local-date";

export const PERIOD_KINDS = ["vacation", "travel", "unavailable", "other"] as const;
export type PeriodKind = (typeof PERIOD_KINDS)[number];

export const REST_KINDS = ["rest", "recovery"] as const;
export type RestKind = (typeof REST_KINDS)[number];

/** Why a session was missed or cut short. */
export const OUTCOME_REASONS = ["work", "tired", "health", "weather", "social", "other"] as const;
export type OutcomeReason = (typeof OUTCOME_REASONS)[number];

/** A part of the planned workout: "5 × 1000 m at 4:45, 90 s rest". Everything is optional. */
export interface PlannedBlock {
  readonly label: string | null;
  readonly reps: number | null;
  readonly distanceM: number | null;
  readonly durationS: number | null;
  readonly paceSPerKm: number | null;
  readonly restS: number | null;
}

/** Only the sport and the day are required. */
export interface PlannedSession {
  readonly id: string;
  readonly localDate: LocalDate;
  readonly sportId: string;
  readonly title: string | null;
  readonly blocks: readonly PlannedBlock[];
  readonly targetDurationS: number | null;
  readonly targetDistanceM: number | null;
  readonly targetPaceSPerKm: number | null;
  readonly notes: string | null;
  readonly goalId: string | null;
  readonly outcomeOverride: OutcomeOverride | null;
  readonly outcomeReason: string | null;
  readonly outcomeReasonCategory: OutcomeReason | null;
}

/** What the calendar needs of an activity; the session screen loads the rest. */
export interface CalendarActivity {
  readonly id: string;
  readonly plannedSessionId: string | null;
  readonly localDate: LocalDate;
  readonly sportId: string;
  readonly title: string | null;
  readonly durationS: number | null;
  readonly distanceM: number | null;
  readonly reps: number | null;
}

export interface TimeAway extends CalendarPeriod {
  readonly id: string;
  readonly kind: PeriodKind;
  readonly label: string | null;
}

export interface RestDays extends RestRule {
  readonly id: string;
  readonly kind: RestKind;
}

export interface CalendarData {
  readonly sessions: readonly PlannedSession[];
  readonly activities: readonly CalendarActivity[];
  readonly periods: readonly TimeAway[];
  readonly restDays: readonly RestDays[];
}
