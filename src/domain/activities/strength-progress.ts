import type { LocalDate } from "../shared/local-date";
import type { Activity, StrengthSet } from "./activity";

export interface PreviousSets {
  readonly date: LocalDate;
  readonly sets: readonly StrengthSet[];
}

/** The sets of an exercise the last day it was done before `day`. Null when it is the first time. */
export function previousSetsOf(exerciseId: string, day: LocalDate, activities: readonly Activity[]): PreviousSets | null {
  const isSame = (set: StrengthSet) => set.exerciseId === exerciseId;
  const before = activities.filter(({ localDate, sets }) => localDate < day && sets.some(isSame));
  const date = before.reduce<LocalDate | null>((latest, { localDate }) => (!latest || localDate > latest ? localDate : latest), null);
  return date && { date, sets: before.filter(({ localDate }) => localDate === date).flatMap(({ sets }) => sets.filter(isSame)) };
}

const heaviestOf = (sets: readonly StrengthSet[]) =>
  sets.reduce<number | null>((heaviest, { weightKg }) => (weightKg !== null && weightKg > (heaviest ?? 0) ? weightKg : heaviest), null);

/** Kilos more (or less) in the heaviest set. Null when one of the days has no weight. */
export function weightChange(sets: readonly StrengthSet[], previous: readonly StrengthSet[]): number | null {
  const [now, before] = [heaviestOf(sets), heaviestOf(previous)];
  return now === null || before === null ? null : now - before;
}
