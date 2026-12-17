import type { LocalDate } from "../shared/local-date";

/** Where an activity came from (`activities.source`). It never changes when the activity is edited. */
export const ACTIVITY_SOURCES = ["manual", "voice", "text", "fit_upload", "garmin", "huawei", "apple"] as const;
export type ActivitySource = (typeof ACTIVITY_SOURCES)[number];

/** One repetition or split: 1000 m in 4:49. */
export interface ActivityRep {
  readonly distanceM: number | null;
  readonly durationS: number | null;
  readonly avgHr: number | null;
}

/** A part of the workout: a set of repetitions, or something with only a name ("calentamiento"). */
export interface ActivityBlock {
  readonly label: string | null;
  readonly restS: number | null;
  readonly reps: readonly ActivityRep[];
}

export interface StrengthSet {
  readonly exerciseId: string;
  readonly reps: number | null;
  readonly weightKg: number | null;
  readonly durationS: number | null;
  readonly rpe: number | null;
  readonly restS: number | null;
}

/** Fields of a single sport, such as the holes of golf. */
export type ExtraValues = Readonly<Record<string, number | boolean>>;

/** What was really done. Only the sport and the day are required. */
export interface Activity {
  readonly id: string;
  readonly plannedSessionId: string | null;
  readonly localDate: LocalDate;
  readonly sportId: string;
  readonly title: string | null;
  readonly startedAt: string | null;
  readonly timezone: string;
  readonly durationS: number | null;
  readonly distanceM: number | null;
  readonly elevationGainM: number | null;
  readonly avgHr: number | null;
  readonly maxHr: number | null;
  readonly rpe: number | null;
  /** How good it felt, from 1 to 10. */
  readonly feeling: number | null;
  readonly notes: string | null;
  readonly extra: ExtraValues;
  readonly source: ActivitySource;
  /** Identifies the file it was imported from, so it is not imported twice. */
  readonly externalId: string | null;
  readonly blocks: readonly ActivityBlock[];
  readonly sets: readonly StrengthSet[];
}

/** Repetitions done in series. Null without any: nothing to compare with the plan. */
export function countReps(blocks: readonly ActivityBlock[]): number | null {
  // A block with one split is a stretch ("10' easy"), as in the plan, where it has no repetitions.
  const reps = blocks.reduce((total, block) => total + (block.reps.length > 1 ? block.reps.length : 0), 0);
  return reps > 0 ? reps : null;
}

/** An activity of which nothing is known yet, apart from its day and sport. */
export function emptyActivity(
  required: Pick<Activity, "localDate" | "sportId" | "timezone" | "source">,
): Omit<Activity, "id"> {
  return {
    plannedSessionId: null,
    title: null,
    startedAt: null,
    durationS: null,
    distanceM: null,
    elevationGainM: null,
    avgHr: null,
    maxHr: null,
    rpe: null,
    feeling: null,
    notes: null,
    extra: {},
    externalId: null,
    blocks: [],
    sets: [],
    ...required,
  };
}
