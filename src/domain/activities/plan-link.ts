import type { PlannedBlock, PlannedSession } from "../calendar/calendar";
import type { LocalDate } from "../shared/local-date";
import { type Activity, type ActivityBlock, emptyActivity } from "./activity";

/** More than this is a typing mistake or rope jumps, not series with splits. */
const MAX_REPS = 100;

function toDoneBlock({ label, reps, distanceM, durationS, restS }: PlannedBlock): ActivityBlock {
  const hasAmount = distanceM !== null || durationS !== null || (reps ?? 0) > 1;
  const count = hasAmount ? (reps ?? 1) : 0;
  return {
    label: label ?? (count > MAX_REPS ? `${count} repeticiones` : null),
    restS,
    reps: count > MAX_REPS ? [] : Array.from({ length: count }, () => ({ distanceM, durationS, avgHr: null })),
  };
}

/**
 * The activity of a session done just as planned. A target pace is not a measured time, so the splits
 * keep only what the plan says of each one.
 */
export function activityAsPlanned(plan: PlannedSession, timezone: string): Omit<Activity, "id"> {
  return {
    ...emptyActivity({ localDate: plan.localDate, sportId: plan.sportId, timezone, source: "manual" }),
    plannedSessionId: plan.id,
    title: plan.title,
    distanceM: plan.targetDistanceM,
    durationS: plan.targetDurationS,
    blocks: plan.blocks.map(toDoneBlock),
  };
}

interface PlansAndActivities {
  readonly sessions: readonly PlannedSession[];
  readonly activities: readonly Pick<Activity, "id" | "plannedSessionId">[];
}

/** The plans of a day that nothing else has fulfilled yet. `exceptId` is the activity being edited. */
export function openPlansOf(day: LocalDate, { sessions, activities }: PlansAndActivities, exceptId?: string): PlannedSession[] {
  const taken = new Set(activities.filter(({ id }) => id !== exceptId).map(({ plannedSessionId }) => plannedSessionId));
  return sessions.filter(({ id, localDate }) => localDate === day && !taken.has(id));
}

/** The plan that an activity most likely fulfils: same day and same sport. */
export function matchPlan(
  { localDate, sportId }: Pick<Activity, "localDate" | "sportId">,
  data: PlansAndActivities,
): PlannedSession | null {
  return openPlansOf(localDate, data).find((plan) => plan.sportId === sportId) ?? null;
}
