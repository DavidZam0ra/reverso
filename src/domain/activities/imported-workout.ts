import { type LocalDate, localDateInTimeZone } from "../shared/local-date";
import { type Activity, type ActivityBlock, type ActivityRep, emptyActivity } from "./activity";

/** Sport names of the FIT format, the ones the catalog uses (`sports.fit_sport`, `sports.fit_sub_sport`). */
export interface FitSport {
  readonly sport: string;
  readonly subSport: string;
}

export interface ImportedLap {
  readonly kind: "active" | "rest" | "warmup" | "cooldown";
  readonly distanceM: number | null;
  readonly durationS: number | null;
  readonly avgHr: number | null;
}

/** A workout as a watch or another app saved it in a file. */
export interface ImportedWorkout {
  /** The same file always gives the same id. */
  readonly externalId: string;
  readonly sport: FitSport | null;
  readonly title: string | null;
  readonly startedAt: Date;
  readonly durationS: number | null;
  readonly distanceM: number | null;
  readonly elevationGainM: number | null;
  readonly avgHr: number | null;
  readonly maxHr: number | null;
  readonly laps: readonly ImportedLap[];
}

export interface SportWithFit {
  readonly id: string;
  readonly fit: FitSport | null;
}

/** The sport of the catalog for the one in the file: the exact one or, without it, its general one. */
export function matchSport(sport: FitSport | null, sports: readonly SportWithFit[]): string | null {
  if (!sport) return null;
  const find = (subSport: string) => sports.find(({ fit }) => fit?.sport === sport.sport && fit.subSport === subSport);
  return (find(sport.subSport) ?? find("generic"))?.id ?? null;
}

/** As many as the form and the database take. A longer list comes from automatic laps, not from a series. */
const MAX_LAPS = 100;

const round = (value: number | null, decimals: number) => (value === null ? null : Number(value.toFixed(decimals)));

function toRep({ distanceM, durationS, avgHr }: ImportedLap): ActivityRep {
  return { distanceM: round(distanceM, 2) || null, durationS: round(durationS, 2) || null, avgHr };
}

function median(values: readonly number[]): number | null {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? null;
}

/** Laps in a row of the same kind make a block; the rests say how long the pause was. */
function toBlocks(laps: readonly ImportedLap[]): ActivityBlock[] {
  if (laps.length < 2 || laps.length > MAX_LAPS) return [];
  const rests = laps.flatMap(({ kind, durationS }) => (kind === "rest" && durationS ? [durationS] : []));
  const block = (kind: ImportedLap["kind"], label: string | null, restS: number | null = null): ActivityBlock => ({
    label,
    restS,
    reps: laps.filter((lap) => lap.kind === kind).map(toRep),
  });
  const restS = median(rests);
  return [
    block("warmup", "Calentamiento"),
    block("active", rests.length > 0 ? null : "Vueltas", restS === null ? null : Math.round(restS)),
    block("cooldown", "Vuelta a la calma"),
  ].filter(({ reps }) => reps.length > 0);
}

/** Null when the file has no date that can be used. */
export function toActivity(
  workout: ImportedWorkout,
  { timezone, sports }: { timezone: string; sports: readonly SportWithFit[] },
): Omit<Activity, "id"> | null {
  if (Number.isNaN(workout.startedAt.getTime())) return null;
  const localDate: LocalDate = localDateInTimeZone(workout.startedAt, timezone);
  return {
    ...emptyActivity({ localDate, sportId: matchSport(workout.sport, sports) ?? "", timezone, source: "fit_upload" }),
    title: workout.title?.trim().slice(0, 120) || null,
    startedAt: workout.startedAt.toISOString(),
    durationS: round(workout.durationS, 0) || null,
    distanceM: round(workout.distanceM, 2) || null,
    elevationGainM: round(workout.elevationGainM, 0),
    avgHr: round(workout.avgHr, 0) || null,
    maxHr: round(workout.maxHr, 0) || null,
    externalId: workout.externalId,
    blocks: toBlocks(workout.laps),
  };
}

const SAME_START_MS = 2 * 60_000;

/** The same workout saved by two apps starts at the same time, with a few seconds of difference. */
export function isSameWorkout(a: Pick<Activity, "externalId" | "startedAt">, b: Pick<Activity, "externalId" | "startedAt">): boolean {
  if (a.externalId !== null && a.externalId === b.externalId) return true;
  if (a.startedAt === null || b.startedAt === null) return false;
  return Math.abs(Date.parse(a.startedAt) - Date.parse(b.startedAt)) <= SAME_START_MS;
}

export type WorkoutKey = Pick<Activity, "externalId" | "startedAt">;

const MINUTE_MS = 60_000;
const minuteOf = (startedAt: string) => Math.floor(Date.parse(startedAt) / MINUTE_MS);

/**
 * The workouts that are not already there, nor twice in the file: an export has the same
 * workout from the watch and from the phone. Fast enough for years of them.
 */
export function pickNewWorkouts<T extends WorkoutKey>(found: readonly T[], known: readonly WorkoutKey[]): { fresh: T[]; repeated: number } {
  const ids = new Set<string>();
  const minutes = new Map<number, WorkoutKey[]>();
  const add = (key: WorkoutKey) => {
    if (key.externalId) ids.add(key.externalId);
    if (key.startedAt) minutes.set(minuteOf(key.startedAt), [...(minutes.get(minuteOf(key.startedAt)) ?? []), key]);
  };
  const isKnown = (key: WorkoutKey) => {
    if (key.externalId && ids.has(key.externalId)) return true;
    if (!key.startedAt) return false;
    const minute = minuteOf(key.startedAt);
    const near = [-2, -1, 0, 1, 2].flatMap((step) => minutes.get(minute + step) ?? []);
    return near.some((other) => isSameWorkout(other, key));
  };
  known.forEach(add);
  const fresh: T[] = [];
  for (const workout of found) {
    if (isKnown(workout)) continue;
    fresh.push(workout);
    add(workout);
  }
  return { fresh, repeated: found.length - fresh.length };
}
