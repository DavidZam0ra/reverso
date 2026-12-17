import { type Activity, countReps } from "../activities/activity";
import { isExemptDay } from "../sessions/exempt-days";
import { deriveSessionStatus, type SessionStatus } from "../sessions/session-status";
import type { LocalDate } from "../shared/local-date";
import type { CalendarData, PlannedBlock, PlannedSession, RestDays, TimeAway } from "./calendar";
import { type DateRange, daysOf } from "./calendar-range";

/** One line of a day: a plan with what was done of it, or something done without a plan. */
export interface SessionView {
  /** Id of the plan, or of the activity when there was none. */
  readonly id: string;
  readonly planned: PlannedSession | null;
  readonly activities: readonly Activity[];
  readonly sportId: string;
  readonly status: SessionStatus;
  /** Missed while away or on a rest day: it does not count against the plan. */
  readonly isExcused: boolean;
}

export interface DayView {
  readonly date: LocalDate;
  readonly sessions: readonly SessionView[];
  readonly periods: readonly TimeAway[];
  readonly restDays: readonly RestDays[];
}

/** Total repetitions of the plan, or null when it has none. One alone is a stretch, not a series: see countReps. */
export function countPlannedReps(blocks: readonly PlannedBlock[]): number | null {
  const reps = blocks.reduce((total, block) => total + (block.reps !== null && block.reps > 1 ? block.reps : 0), 0);
  return reps > 0 ? reps : null;
}

/** Puts plan and reality together, day by day. Sessions stay on the day they were planned for. */
export function buildCalendarDays(
  data: Pick<CalendarData, "sessions" | "activities" | "periods" | "restDays">,
  range: DateRange, today: LocalDate): DayView[] {
  const { sessions, activities, periods, restDays } = data;
  const plannedIds = new Set(sessions.map(({ id }) => id));
  const linked = Map.groupBy(
    activities.filter(({ plannedSessionId }) => plannedSessionId !== null && plannedIds.has(plannedSessionId)),
    ({ plannedSessionId }) => plannedSessionId,
  );
  const plannedByDay = Map.groupBy(sessions, ({ localDate }) => localDate);
  // Without its plan (none, or deleted) an activity stands on its own.
  const extraByDay = Map.groupBy(
    activities.filter(({ plannedSessionId }) => plannedSessionId === null || !plannedIds.has(plannedSessionId)),
    ({ localDate }) => localDate,
  );

  return daysOf(range).map((date) => {
    const isExempt = isExemptDay(date, { periods, restRules: restDays });
    const planned = (plannedByDay.get(date) ?? []).map((session): SessionView => {
      const done = linked.get(session.id) ?? [];
      const facts = { ...session, targetReps: countPlannedReps(session.blocks) };
      const reality = done.map((activity) => ({ ...activity, reps: countReps(activity.blocks) }));
      const status = deriveSessionStatus({ planned: facts, activities: reality }, today);
      const isExcused = status === "missed" && isExempt;
      return { id: session.id, planned: session, activities: done, sportId: session.sportId, status, isExcused };
    });
    const extra = (extraByDay.get(date) ?? []).map(
      (activity): SessionView => ({
        id: activity.id,
        planned: null,
        activities: [activity],
        sportId: activity.sportId,
        status: "extra",
        isExcused: false,
      }),
    );
    return {
      date,
      sessions: [...planned, ...extra],
      periods: periods.filter(({ startDate, endDate }) => startDate <= date && date <= endDate),
      restDays: restDays.filter((rule) => isExemptDay(date, { restRules: [rule] })),
    };
  });
}

export interface CalendarSummary {
  readonly done: number;
  readonly partial: number;
  readonly modified: number;
  /** Without the excused ones. */
  readonly missed: number;
  readonly daysAway: number;
}

/** Extra sessions count as done: they were trained. */
export function summarizeDays(days: readonly DayView[]): CalendarSummary {
  const sessions = days.flatMap((day) => day.sessions);
  const countOf = (...statuses: SessionStatus[]) =>
    sessions.filter(({ status, isExcused }) => statuses.includes(status) && !isExcused).length;
  return {
    done: countOf("done", "extra"),
    partial: countOf("partial"),
    modified: countOf("modified"),
    missed: countOf("missed"),
    daysAway: days.filter(({ periods }) => periods.length > 0).length,
  };
}
