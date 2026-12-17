import type { Activity } from "../activities/activity";
import { type DateRange, daysOf } from "../calendar/calendar-range";
import { calculateWeeklyLoads } from "../metrics/training-load";
import { type CalendarPeriod, isExemptDay } from "../sessions/exempt-days";
import { addDays, type LocalDate, startOfWeek } from "../shared/local-date";

const sum = (amounts: readonly (number | null)[]) => amounts.reduce<number>((total, amount) => total + (amount ?? 0), 0);
const sumIfAny = (amounts: readonly (number | null)[]) => (amounts.some((amount) => amount !== null) ? sum(amounts) : null);

export const within = ({ from, to }: DateRange) => ({ localDate }: { readonly localDate: LocalDate }) => from <= localDate && localDate <= to;

/** Seconds trained since the first day of the range, day by day, up to `until`. */
export function accumulateTime(activities: readonly Activity[], range: DateRange, until: LocalDate): number[] {
  const byDay = Map.groupBy(activities, ({ localDate }) => localDate);
  let total = 0;
  return daysOf({ from: range.from, to: until < range.to ? until : range.to }).map((day) => {
    total += sum((byDay.get(day) ?? []).map(({ durationS }) => durationS));
    return total;
  });
}

export interface SportVolume {
  readonly sportId: string;
  readonly sessions: number;
  /** Null when no workout has it. */
  readonly durationS: number | null;
  readonly distanceM: number | null;
}

/** The most practised first. */
export function volumeBySport(activities: readonly Activity[]): SportVolume[] {
  return [...Map.groupBy(activities, ({ sportId }) => sportId)]
    .map(([sportId, done]) => ({
      sportId,
      sessions: done.length,
      durationS: sumIfAny(done.map(({ durationS }) => durationS)),
      distanceM: sumIfAny(done.map(({ distanceM }) => distanceM)),
    }))
    .sort((a, b) => b.sessions - a.sessions || (b.durationS ?? 0) - (a.durationS ?? 0));
}

export interface WeekEffort {
  readonly weekStart: LocalDate;
  /** Null when nothing trained that week has both effort and time. */
  readonly load: number | null;
  readonly activitiesWithoutLoad: number;
  /** A quiet week while away is not a bad week. */
  readonly isAway: boolean;
}

const DAYS_PER_WEEK = 7;

/** Every week that touches the range, also the empty ones. */
export function effortByWeek(
  activities: readonly Activity[],
  periods: readonly CalendarPeriod[],
  { from, to }: DateRange,
): WeekEffort[] {
  const loads = new Map(calculateWeeklyLoads(activities).map((week) => [week.weekStart, week]));
  const weeks: WeekEffort[] = [];
  for (let weekStart = startOfWeek(from); weekStart <= to; weekStart = addDays(weekStart, DAYS_PER_WEEK)) {
    const { load = null, activitiesWithoutLoad = 0 } = loads.get(weekStart) ?? {};
    const days = daysOf({ from: weekStart, to: addDays(weekStart, DAYS_PER_WEEK - 1) });
    weeks.push({ weekStart, load, activitiesWithoutLoad, isAway: days.some((day) => isExemptDay(day, { periods })) });
  }
  return weeks;
}
