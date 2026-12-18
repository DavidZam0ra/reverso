import { addDays, type LocalDate, startOfWeek } from "../shared/local-date";

/** A session the coach wants to add. Only what the limits need. */
export interface ProposedSession {
  readonly localDate: LocalDate;
  readonly durationS: number | null;
}

/** What is already in the calendar near the proposal. */
export interface TrainingDay {
  readonly localDate: LocalDate;
  readonly durationS: number | null;
}

export type LimitBreak = "past" | "too_far" | "no_rest_day" | "too_much_load";

/** The coach plans the next two weeks at most. */
export const MAX_DAYS_AHEAD = 14;
/** The week can grow by this much at most, against the last weeks (docs/contexto.md, 7). */
export const MAX_WEEKLY_INCREASE = 0.1;
/** A day without training each week. */
const MAX_TRAINING_DAYS_PER_WEEK = 6;
const RECENT_WEEKS = 3;
/** Someone who starts from nothing can still do a little. */
const MIN_WEEKLY_BASE_S = 90 * 60;

const minutesOf = (days: readonly TrainingDay[]) => days.reduce((total, { durationS }) => total + (durationS ?? 0), 0);
const inWeek = (week: LocalDate) => ({ localDate }: TrainingDay) => localDate >= week && localDate <= addDays(week, 6);

/** The most a week can have: 10 % over the average of the last three, which come from `done`. */
export function weeklyLimitS(done: readonly TrainingDay[], today: LocalDate): number {
  const thisWeek = startOfWeek(today);
  const weeks = Array.from({ length: RECENT_WEEKS }, (_, index) => addDays(thisWeek, -7 * (index + 1)));
  const average = weeks.reduce((total, week) => total + minutesOf(done.filter(inWeek(week))), 0) / RECENT_WEEKS;
  return Math.max(average, MIN_WEEKLY_BASE_S) * (1 + MAX_WEEKLY_INCREASE);
}

/**
 * Checks the sessions one by one, in order, as if each were added: the first that breaks a limit is left out
 * and the rest are still checked. `planned` are the sessions already planned; `done`, the activities.
 */
export function checkProposal(
  proposed: readonly ProposedSession[],
  { planned, done, today }: { planned: readonly TrainingDay[]; done: readonly TrainingDay[]; today: LocalDate },
): { index: number; problem: LimitBreak | null }[] {
  const limit = weeklyLimitS(done, today);
  const accepted: TrainingDay[] = [];
  return proposed.map((session, index) => {
    const problem = problemOf(session, [...planned, ...done.filter(({ localDate }) => localDate >= startOfWeek(today)), ...accepted], limit, today);
    if (!problem) accepted.push(session);
    return { index, problem };
  });
}

function problemOf(session: ProposedSession, week: readonly TrainingDay[], limit: number, today: LocalDate): LimitBreak | null {
  if (session.localDate < today) return "past";
  if (session.localDate > addDays(today, MAX_DAYS_AHEAD)) return "too_far";
  const sameWeek = [...week.filter(inWeek(startOfWeek(session.localDate))), session];
  if (new Set(sameWeek.map(({ localDate }) => localDate)).size > MAX_TRAINING_DAYS_PER_WEEK) return "no_rest_day";
  if (minutesOf(sameWeek) > limit) return "too_much_load";
  return null;
}
