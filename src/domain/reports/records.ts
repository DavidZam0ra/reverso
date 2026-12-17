import type { Activity } from "../activities/activity";
import type { DateRange } from "../calendar/calendar-range";
import { isPositive } from "../shared/measurement";
import { roundedDistance, timedReps, type TrendPoint } from "./trends";
import { within } from "./volume";

/** fastest: seconds of one repetition. longest: meters. heaviest: kg of one set. */
export interface PersonalRecord {
  readonly kind: "fastest" | "longest" | "heaviest";
  /** The sport, or the exercise of the heaviest. */
  readonly subjectId: string;
  /** Distance of the repetition; only for the fastest. */
  readonly distanceM: number | null;
  readonly best: TrendPoint;
  /** The best one before the period, or null without any. */
  readonly previous: TrendPoint | null;
}

/** More than these would be a list to study, not a motivation. */
const MAX_PER_KIND = 4;

interface Mark extends TrendPoint, Pick<PersonalRecord, "kind" | "subjectId" | "distanceM"> {}

function marksOf(activity: Activity, isPaced: (sportId: string) => boolean): Mark[] {
  const { localDate: date, sportId, distanceM: total, sets } = activity;
  const paced = isPaced(sportId);
  const fastest = paced
    ? timedReps(activity).map(({ distanceM, durationS }): Mark => {
        const distance = roundedDistance(distanceM);
        // The watch measured 1002 m: the time is the one for 1000.
        return { kind: "fastest", subjectId: sportId, distanceM: distance, date, value: (durationS * distance) / distanceM };
      })
    : [];
  const longest = paced && isPositive(total) ? [{ kind: "longest", subjectId: sportId, distanceM: null, date, value: total } as const] : [];
  const heaviest = sets.flatMap(({ exerciseId, weightKg }): Mark[] =>
    isPositive(weightKg) ? [{ kind: "heaviest", subjectId: exerciseId, distanceM: null, date, value: weightKg }] : [],
  );
  return [...fastest, ...longest, ...heaviest];
}

export const isBetter = (kind: PersonalRecord["kind"], value: number, than: number) => (kind === "fastest" ? value < than : value > than);

/** The first day wins a tie: that is when it was achieved. */
function bestOf(kind: PersonalRecord["kind"], marks: readonly Mark[]): TrendPoint | null {
  const sorted = marks.toSorted((a, b) => (a.date < b.date ? -1 : 1));
  const [first, ...rest] = sorted;
  if (!first) return null;
  const { date, value } = rest.reduce((best, mark) => (isBetter(kind, mark.value, best.value) ? mark : best), first);
  return { date, value };
}

/** The best of the period next to the best before it. What was trained most goes first. */
export function personalRecords(activities: readonly Activity[], range: DateRange, isPaced: (sportId: string) => boolean): PersonalRecord[] {
  const marks = activities.filter(({ localDate }) => localDate <= range.to).flatMap((activity) => marksOf(activity, isPaced));
  const inPeriod = within(range);
  const groups = [...Map.groupBy(marks, ({ kind, subjectId, distanceM }) => `${kind}:${subjectId}:${distanceM}`).values()].sort(
    (a, b) => b.length - a.length,
  );
  const records = groups.flatMap((group): PersonalRecord[] => {
    const [first] = group;
    if (!first) return [];
    const { kind, subjectId, distanceM } = first;
    const best = bestOf(kind, group.filter(({ date }) => inPeriod({ localDate: date })));
    return best ? [{ kind, subjectId, distanceM, best, previous: bestOf(kind, group.filter(({ date }) => date < range.from)) }] : [];
  });
  return (["fastest", "longest", "heaviest"] as const).flatMap((kind) =>
    records.filter((record) => record.kind === kind).slice(0, MAX_PER_KIND),
  );
}
