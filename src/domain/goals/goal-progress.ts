import type { CalendarData } from "../calendar/calendar";
import { buildCalendarDays } from "../calendar/calendar-days";
import { calculatePace } from "../metrics/pace";
import { INCOMPLETE_MATCH_VALUE } from "../sessions/plan-compliance";
import { addDays, type LocalDate } from "../shared/local-date";
import type { Goal } from "./goal";

/** Where the percentage comes from: the sessions of the plan of the goal, by what happened. */
export interface GoalProgress {
  readonly done: number;
  /** Done in part or changed: half of their value. */
  readonly partial: number;
  readonly missed: number;
  /** Missed while away or on a rest day: they leave the count. */
  readonly excused: number;
  /** Still to come. */
  readonly pending: number;
  /** From 0 to 100, or null without sessions in the plan of the goal. */
  readonly percent: number | null;
}

type Data = Pick<CalendarData, "sessions" | "activities" | "periods" | "restDays">;

const earliest = (dates: readonly LocalDate[]) => dates.reduce((first, date) => (date < first ? date : first));
const latest = (dates: readonly LocalDate[]) => dates.reduce((last, date) => (date > last ? date : last));

/**
 * The way covered: each session of the plan of the goal is worth the same. Done = 1, in part or changed = 0.5,
 * missed = 0, and the days away do not count. Training more than the plan does not add (docs/contexto.md, 6b).
 */
export function goalProgress(goal: Pick<Goal, "id">, data: Data, today: LocalDate): GoalProgress {
  const sessions = data.sessions.filter(({ goalId }) => goalId === goal.id);
  const empty = { done: 0, partial: 0, missed: 0, excused: 0, pending: 0, percent: null };
  if (sessions.length === 0) return empty;
  const dates = sessions.map(({ localDate }) => localDate);
  const views = buildCalendarDays({ ...data, sessions }, { from: earliest(dates), to: latest(dates) }, today)
    .flatMap((day) => day.sessions)
    .filter(({ planned }) => planned !== null);
  const count = (test: (view: (typeof views)[number]) => boolean) => views.filter(test).length;
  const done = count(({ status }) => status === "done");
  const partial = count(({ status }) => status === "partial" || status === "modified");
  const excused = count(({ status, isExcused }) => status === "missed" && isExcused);
  const missed = count(({ status, isExcused }) => status === "missed" && !isExcused);
  const pending = count(({ status }) => status === "planned");
  const total = done + partial + missed + pending;
  const percent = total === 0 ? null : Math.round(((done + partial * INCOMPLETE_MATCH_VALUE) / total) * 100);
  return { done, partial, missed, excused, pending, percent };
}

export type GoalStanding = "on_track" | "behind" | "ahead" | "unknown";

export type StandingReason =
  | { readonly kind: "milestone_missed"; readonly description: string; readonly dueDate: LocalDate }
  | { readonly kind: "milestones_met"; readonly count: number }
  | { readonly kind: "plan_done"; readonly percent: number }
  | { readonly kind: "pace"; readonly paceSPerKm: number; readonly targetPaceSPerKm: number; readonly date: LocalDate };

/** Below this share of the plan done so far, it is behind. */
const MIN_PLAN_SHARE = 0.6;
/** And from this one, with the pace, ahead. */
const GOOD_PLAN_SHARE = 0.8;
/** Fewer resolved sessions say nothing. */
const MIN_RESOLVED = 3;
const RECENT_DAYS = 28;
/** A workout this long next to the race says something of its pace; a short one does not. */
const MIN_DISTANCE_SHARE = 0.5;

/** The best pace of the last weeks in workouts long enough to compare with the race. */
function recentPace(goal: Goal, activities: Data["activities"], today: LocalDate) {
  if (goal.distanceM === null) return null;
  const from = addDays(today, -RECENT_DAYS);
  const minDistance = goal.distanceM * MIN_DISTANCE_SHARE;
  const paces = activities.flatMap(({ sportId, localDate, distanceM, durationS }) => {
    const pace = sportId === goal.sportId && localDate >= from && localDate <= today && (distanceM ?? 0) >= minDistance
      ? calculatePace(distanceM, durationS, "km")
      : null;
    return pace ? [{ paceSPerKm: pace.seconds, date: localDate }] : [];
  });
  return paces.reduce<(typeof paces)[number] | null>((best, pace) => (!best || pace.paceSPerKm < best.paceSPerKm ? pace : best), null);
}

/**
 * Whether the goal is on its way, from facts that the user can check: milestones, the plan done so far
 * and the recent pace. Never a probability (docs/contexto.md, 6b).
 */
export function goalStanding(goal: Goal, progress: GoalProgress, data: Data, today: LocalDate): { standing: GoalStanding; reasons: StandingReason[] } {
  const reasons: StandingReason[] = [];
  const overdue = goal.milestones.filter(({ dueDate, isAchieved }) => !isAchieved && dueDate !== null && dueDate < today);
  for (const { description, dueDate } of overdue) reasons.push({ kind: "milestone_missed", description, dueDate: dueDate as LocalDate });
  const met = goal.milestones.filter(({ isAchieved }) => isAchieved).length;
  if (met > 0) reasons.push({ kind: "milestones_met", count: met });

  const resolved = progress.done + progress.partial + progress.missed;
  const share = resolved >= MIN_RESOLVED ? (progress.done + progress.partial * INCOMPLETE_MATCH_VALUE) / resolved : null;
  if (share !== null) reasons.push({ kind: "plan_done", percent: Math.round(share * 100) });

  const target = calculatePace(goal.distanceM, goal.targetTimeS, "km");
  const pace = target && recentPace(goal, data.activities, today);
  if (target && pace) reasons.push({ kind: "pace", ...pace, targetPaceSPerKm: target.seconds });

  const isBehind = overdue.length > 0 || (share !== null && share < MIN_PLAN_SHARE);
  const isPaceReached = target !== null && pace !== null && pace.paceSPerKm <= target.seconds;
  const standing: GoalStanding = isBehind
    ? "behind"
    : isPaceReached && (share ?? 1) >= GOOD_PLAN_SHARE
      ? "ahead"
      : reasons.length > 0
        ? "on_track"
        : "unknown";
  return { standing, reasons };
}

/** Active ones first, the main one before, then by date. */
export function sortGoals<T extends Pick<Goal, "status" | "priority" | "eventDate">>(goals: readonly T[]): T[] {
  const rank = ({ status, priority }: T) => (status === "active" ? (priority === "main" ? 0 : 1) : 2);
  return goals.toSorted((a, b) => rank(a) - rank(b) || (a.eventDate < b.eventDate ? -1 : a.eventDate > b.eventDate ? 1 : 0));
}

/** The goal a new session of that sport and day goes to: the main one, if more than one fits. */
export function goalFor(goals: readonly Goal[], sportId: string, day: LocalDate): Goal | null {
  return sortGoals(goals).find((goal) => goal.status === "active" && goal.sportId === sportId && goal.startDate <= day && day <= goal.eventDate) ?? null;
}
