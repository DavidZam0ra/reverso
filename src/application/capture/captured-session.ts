import type { OutcomeReason } from "@/domain/calendar/calendar";
import type { LocalDate } from "@/domain/shared/local-date";

export const CAPTURE_STATUSES = ["done", "planned", "missed"] as const;

export interface CapturedSeries {
  readonly label: string | null;
  readonly reps: number | null;
  readonly distanceM: number | null;
  /** The time of each repetition, or one for all of them. */
  readonly timesS: readonly number[];
  readonly paceSPerKm: number | null;
  readonly restS: number | null;
}

export interface CapturedExercise {
  readonly name: string;
  readonly sets: readonly { readonly reps: number | null; readonly weightKg: number | null; readonly durationS: number | null }[];
}

/** What the AI understood of one session. Nothing is saved until the user confirms it. */
export interface CapturedSession {
  readonly status: (typeof CAPTURE_STATUSES)[number];
  readonly localDate: LocalDate;
  /** Null when the note does not say it: the user chooses. */
  readonly sportId: string | null;
  /** "I did what I had planned". */
  readonly isAsPlanned: boolean;
  readonly title: string | null;
  readonly distanceM: number | null;
  readonly durationS: number | null;
  readonly paceSPerKm: number | null;
  readonly elevationGainM: number | null;
  readonly avgHr: number | null;
  readonly maxHr: number | null;
  readonly rpe: number | null;
  readonly feeling: number | null;
  readonly notes: string | null;
  readonly missedReason: OutcomeReason | null;
  readonly series: readonly CapturedSeries[];
  readonly exercises: readonly CapturedExercise[];
}
