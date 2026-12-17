import type { Activity, ActivityRep } from "../activities/activity";
import type { Goal } from "../goals/goal";
import { calculatePace } from "../metrics/pace";
import { isPositive } from "../shared/measurement";
import type { LocalDate } from "../shared/local-date";

export interface TrendPoint {
  readonly date: LocalDate;
  readonly value: number;
}

/** The pace of one kind of session. `distanceM` is the one of its repetitions; null for the whole workout. */
export interface PaceTrend {
  readonly sportId: string;
  readonly distanceM: number | null;
  /** Seconds per km: less is faster. */
  readonly points: readonly TrendPoint[];
  readonly target: { readonly goalName: string; readonly paceSPerKm: number } | null;
}

export interface StrengthTrend {
  readonly exerciseId: string;
  /** The heaviest set of each day, in kg. */
  readonly points: readonly TrendPoint[];
}

/** One alone is not a trend. */
const MIN_POINTS = 2;

const byDate = (a: TrendPoint, b: TrendPoint) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const byMostPoints = (a: { points: readonly unknown[] }, b: { points: readonly unknown[] }) => b.points.length - a.points.length;

type TimedRep = { readonly distanceM: number; readonly durationS: number };

/** Repetitions of a series, with distance and time. A stretch alone ("10' easy") is not one. */
export function timedReps({ blocks }: Activity): TimedRep[] {
  const isTimed = (rep: ActivityRep): rep is ActivityRep & TimedRep => isPositive(rep.distanceM) && isPositive(rep.durationS);
  return blocks.flatMap(({ reps }) => (reps.length > 1 ? reps.filter(isTimed) : []));
}

/** A watch measures 1002 m where the person did 1000: both are the same series. */
export const roundedDistance = (distanceM: number) =>
  distanceM >= 1000 ? Math.round(distanceM / 100) * 100 : Math.round(distanceM / 25) * 25;

const totalOf = (reps: readonly TimedRep[], key: keyof TimedRep) => reps.reduce((total, rep) => total + rep[key], 0);

interface PacePoint extends TrendPoint {
  readonly sportId: string;
  readonly distanceM: number | null;
}

function pacesOf(activity: Activity): PacePoint[] {
  const { sportId, localDate: date } = activity;
  const pace = calculatePace(activity.distanceM, activity.durationS, "km");
  const series = [...Map.groupBy(timedReps(activity), (rep) => roundedDistance(rep.distanceM))];
  return [
    ...(pace ? [{ sportId, distanceM: null, date, value: pace.seconds }] : []),
    ...series.map(([distanceM, reps]) => ({
      sportId,
      distanceM,
      date,
      // Total time over total distance, so every metre weighs the same.
      value: (totalOf(reps, "durationS") * 1000) / totalOf(reps, "distanceM"),
    })),
  ];
}

/** The pace of the next goal of that sport, the main one first. */
function targetOf(sportId: string, goals: readonly Goal[]): PaceTrend["target"] {
  const [goal] = goals
    .filter((candidate) => candidate.sportId === sportId && candidate.status === "active")
    .sort((a, b) => Number(b.priority === "main") - Number(a.priority === "main") || (a.eventDate < b.eventDate ? -1 : 1));
  const pace = goal && calculatePace(goal.distanceM, goal.targetTimeS, "km");
  return goal && pace ? { goalName: goal.name, paceSPerKm: pace.seconds } : null;
}

/** Only the sports measured by pace. The series first, because they compare like with like. */
export function paceTrends(activities: readonly Activity[], goals: readonly Goal[], isPaced: (sportId: string) => boolean): PaceTrend[] {
  const points = activities.filter(({ sportId }) => isPaced(sportId)).flatMap(pacesOf);
  return [...Map.groupBy(points, ({ sportId, distanceM }) => `${sportId}:${distanceM ?? "all"}`).values()]
    .filter((group) => group.length >= MIN_POINTS)
    .flatMap((group): PaceTrend[] => {
      const [first] = group;
      if (!first) return [];
      const { sportId, distanceM } = first;
      return [{ sportId, distanceM, points: group.toSorted(byDate).map(({ date, value }) => ({ date, value })), target: targetOf(sportId, goals) }];
    })
    .sort((a, b) => Number(a.distanceM === null) - Number(b.distanceM === null) || byMostPoints(a, b));
}

export function strengthTrends(activities: readonly Activity[]): StrengthTrend[] {
  const heaviest = new Map<string, Map<LocalDate, number>>();
  for (const { localDate, sets } of activities) {
    for (const { exerciseId, weightKg } of sets) {
      if (!isPositive(weightKg)) continue;
      const days = heaviest.get(exerciseId) ?? new Map<LocalDate, number>();
      days.set(localDate, Math.max(days.get(localDate) ?? 0, weightKg));
      heaviest.set(exerciseId, days);
    }
  }
  return [...heaviest]
    .map(([exerciseId, days]) => ({ exerciseId, points: [...days].map(([date, value]) => ({ date, value })).sort(byDate) }))
    .filter(({ points }) => points.length >= MIN_POINTS)
    .sort(byMostPoints);
}
