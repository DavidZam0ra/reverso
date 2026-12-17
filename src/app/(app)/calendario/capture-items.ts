import type { CalendarEdit } from "@/application/calendar/calendar-edits";
import type { CapturedExercise, CapturedSeries, CapturedSession } from "@/application/capture/captured-session";
import { MAX_REPS_PER_BLOCK, MAX_SETS } from "@/application/sync/record-payloads";
import {
  type Activity,
  type ActivityBlock,
  type ActivitySource,
  emptyActivity,
  type StrengthSet,
} from "@/domain/activities/activity";
import { activityAsPlanned, matchPlan, openPlansOf } from "@/domain/activities/plan-link";
import type { StrengthExercise } from "@/domain/activities/strength-exercise";
import type { CalendarData, PlannedBlock, PlannedSession } from "@/domain/calendar/calendar";
import { formatDuration } from "@/domain/metrics/duration";
import { nameKey } from "@/domain/shared/name-key";
import { activityEdits, saveRecord } from "./calendar-commits";

/** A session of the note, ready to save once the user agrees. */
export type CaptureItem =
  | { readonly kind: "done"; readonly activity: Activity; readonly created: readonly StrengthExercise[] }
  | { readonly kind: "planned" | "missed"; readonly plan: PlannedSession };

export interface CaptureContext {
  readonly data: CalendarData;
  readonly exercises: readonly StrengthExercise[];
  readonly timeZone: string;
  readonly source: Extract<ActivitySource, "voice" | "text">;
}

const METERS_PER_KM = 1000;
const MAX_PLANNED_BLOCKS = 30;

/** The third value, when the note gives two of distance, time and pace. */
function completeAmounts({ distanceM, durationS, paceSPerKm }: Pick<CapturedSession, "distanceM" | "durationS" | "paceSPerKm">) {
  if (paceSPerKm === null) return { distanceM, durationS };
  return {
    distanceM: distanceM ?? (durationS === null ? null : Math.round((durationS / paceSPerKm) * METERS_PER_KM)),
    durationS: durationS ?? (distanceM === null ? null : Math.round((distanceM * paceSPerKm) / METERS_PER_KM)),
  };
}

function toDoneBlock({ label, reps, distanceM, timesS, paceSPerKm, restS }: CapturedSeries): ActivityBlock {
  const atPace = paceSPerKm !== null && distanceM !== null ? Math.round((distanceM * paceSPerKm) / METERS_PER_KM) : null;
  const hasAmount = distanceM !== null || timesS.length > 0;
  const count = Math.max(reps ?? 0, timesS.length, hasAmount ? 1 : 0);
  const timeOf = (index: number) => (timesS.length === 1 ? timesS[0] : timesS[index]) ?? atPace;
  const isTooLong = count > MAX_REPS_PER_BLOCK;
  return {
    label: label ?? (isTooLong ? `${count} repeticiones` : null),
    restS,
    reps: isTooLong ? [] : Array.from({ length: count }, (_, index) => ({ distanceM, durationS: timeOf(index), avgHr: null })),
  };
}

const toPlannedBlock = ({ label, reps, distanceM, timesS, paceSPerKm, restS }: CapturedSeries): PlannedBlock => ({
  label,
  reps,
  distanceM,
  durationS: timesS[0] ?? null,
  paceSPerKm,
  restS,
});

/** A plan has no sets of its own, so each exercise is a line of it: "Sentadilla 4 × 8 a 60 kg". */
function describeExercise({ name, sets }: CapturedExercise): PlannedBlock {
  const [first] = sets;
  const work = first?.reps ?? (first?.durationS ? formatDuration(first.durationS) : null);
  const weight = first?.weightKg ? ` a ${String(first.weightKg).replace(".", ",")} kg` : "";
  const label = `${name} ${sets.length}${work === null ? " series" : ` × ${work}`}${weight}`;
  return { label: label.slice(0, 80), reps: null, distanceM: null, durationS: null, paceSPerKm: null, restS: null };
}

function toSets(captured: readonly CapturedExercise[], known: readonly StrengthExercise[]) {
  const byName = new Map(known.map((exercise) => [nameKey(exercise.name), exercise]));
  const created: StrengthExercise[] = [];
  const sets = captured.flatMap(({ name, sets: done }): StrengthSet[] => {
    const key = nameKey(name);
    let exercise = byName.get(key);
    if (!exercise) {
      exercise = { id: crypto.randomUUID(), name };
      byName.set(key, exercise);
      created.push(exercise);
    }
    const exerciseId = exercise.id;
    return done.map((set) => ({ ...set, exerciseId, rpe: null, restS: null }));
  });
  return { sets: sets.slice(0, MAX_SETS), created };
}

/** Only what the note says, over what is already there. */
function withKnown<T extends object>(base: T, known: Partial<Record<keyof T, unknown>>): T {
  return { ...base, ...Object.fromEntries(Object.entries(known).filter(([, value]) => value !== null)) };
}

/** The plan the note talks about: the one of that sport, or the only one left when it names none. */
function planOf({ localDate, sportId }: CapturedSession, data: CalendarData): PlannedSession | null {
  if (sportId) return matchPlan({ localDate, sportId }, data);
  const open = openPlansOf(localDate, data).filter(({ outcomeOverride }) => outcomeOverride !== "missed");
  return open.length === 1 ? (open[0] ?? null) : null;
}

function toDone(session: CapturedSession, { data, exercises, timeZone, source }: CaptureContext): CaptureItem {
  const { localDate, title, elevationGainM, avgHr, maxHr, rpe, feeling, notes, series } = session;
  const plan = planOf(session, data);
  const base =
    session.isAsPlanned && plan
      ? { ...activityAsPlanned(plan, timeZone), source }
      : {
          ...emptyActivity({ localDate, sportId: session.sportId ?? plan?.sportId ?? "", timezone: timeZone, source }),
          plannedSessionId: plan?.id ?? null,
        };
  const { sets, created } = toSets(session.exercises, exercises);
  return {
    kind: "done",
    activity: {
      id: crypto.randomUUID(),
      ...withKnown(base, { ...completeAmounts(session), title, elevationGainM, avgHr, maxHr, rpe, feeling, notes }),
      ...(series.length > 0 && { blocks: series.map(toDoneBlock) }),
      ...(sets.length > 0 && { sets }),
    },
    created,
  };
}

function newPlan(session: CapturedSession): PlannedSession {
  return {
    id: crypto.randomUUID(),
    localDate: session.localDate,
    sportId: session.sportId ?? "",
    title: session.title,
    blocks: [...session.series.map(toPlannedBlock), ...session.exercises.map(describeExercise)].slice(0, MAX_PLANNED_BLOCKS),
    targetDurationS: session.durationS,
    targetDistanceM: session.distanceM,
    targetPaceSPerKm: session.paceSPerKm,
    notes: session.notes,
    goalId: null,
    outcomeOverride: null,
    outcomeReason: null,
    outcomeReasonCategory: null,
  };
}

function toCaptureItem(session: CapturedSession, context: CaptureContext): CaptureItem {
  if (session.status === "done") return toDone(session, context);
  if (session.status === "planned") return { kind: "planned", plan: newPlan(session) };
  const plan = planOf(session, context.data) ?? { ...newPlan(session), notes: null };
  return {
    kind: "missed",
    plan: {
      ...plan,
      outcomeOverride: "missed",
      outcomeReason: session.notes?.slice(0, 500) ?? plan.outcomeReason,
      outcomeReasonCategory: session.missedReason ?? plan.outcomeReasonCategory,
    },
  };
}

/** In order. Two sessions of the same sport in one note cannot both fulfil one plan. */
export function toCaptureItems(sessions: readonly CapturedSession[], context: CaptureContext): CaptureItem[] {
  const taken = new Set<string>();
  return sessions.map((session) => {
    const free = context.data.sessions.filter(({ id }) => !taken.has(id));
    const item = toCaptureItem(session, { ...context, data: { ...context.data, sessions: free } });
    const planId = item.kind === "done" ? item.activity.plannedSessionId : item.plan.id;
    if (planId) taken.add(planId);
    return item;
  });
}

const recordOf = (item: CaptureItem) => (item.kind === "done" ? item.activity : item.plan);
/** Empty when the note did not say the sport. */
export const sportIdOf = (item: CaptureItem) => recordOf(item).sportId;
export const dayOf = (item: CaptureItem) => recordOf(item).localDate;

/** The sport the note did not say. With it, the activity finds its plan. */
export function withSport(item: CaptureItem, sportId: string, data: CalendarData): CaptureItem {
  if (item.kind !== "done") return { ...item, plan: { ...item.plan, sportId } };
  const plannedSessionId = matchPlan({ localDate: item.activity.localDate, sportId }, data)?.id ?? null;
  return { ...item, activity: { ...item.activity, sportId, plannedSessionId } };
}

export function itemEdits(item: CaptureItem, data: CalendarData): CalendarEdit[] {
  return item.kind === "done"
    ? activityEdits(item.activity, item.created, data)
    : [saveRecord("planned_sessions", item.plan)];
}
