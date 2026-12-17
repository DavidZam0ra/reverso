import { type LocalDate, startOfWeek } from "../shared/local-date";
import { isPositive } from "../shared/measurement";

const MIN_RPE = 1;
const MAX_RPE = 10;
const SECONDS_PER_MINUTE = 60;

export interface SessionEffort {
  readonly durationS?: number | null;
  /** Perceived effort of the whole session, from 1 to 10. */
  readonly rpe?: number | null;
}

/** Session RPE × minutes. Null, not 0, when either is missing: the load is unknown. */
export function calculateTrainingLoad({ durationS, rpe }: SessionEffort): number | null {
  if (!isPositive(durationS) || !isPositive(rpe) || rpe < MIN_RPE || rpe > MAX_RPE) return null;
  return (rpe * durationS) / SECONDS_PER_MINUTE;
}

export interface WeeklyLoad {
  /** Monday of the week. */
  readonly weekStart: LocalDate;
  /** Sum of the known loads, or null when no activity of the week has one. */
  readonly load: number | null;
  /** Activities whose load is unknown: above 0, the sum is incomplete. */
  readonly activitiesWithoutLoad: number;
}

/** Load per week (Monday to Sunday), oldest first. Weeks without activities are not listed. */
export function calculateWeeklyLoads(
  activities: readonly (SessionEffort & { readonly localDate: LocalDate })[],
): WeeklyLoad[] {
  const weeks = new Map<LocalDate, WeeklyLoad>();
  for (const activity of activities) {
    const weekStart = startOfWeek(activity.localDate);
    const week = weeks.get(weekStart) ?? { weekStart, load: null, activitiesWithoutLoad: 0 };
    const load = calculateTrainingLoad(activity);
    weeks.set(
      weekStart,
      load === null
        ? { ...week, activitiesWithoutLoad: week.activitiesWithoutLoad + 1 }
        : { ...week, load: (week.load ?? 0) + load },
    );
  }
  return [...weeks.values()].sort((a, b) => (a.weekStart < b.weekStart ? -1 : 1));
}
