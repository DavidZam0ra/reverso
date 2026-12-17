import type { CalendarData, OutcomeReason } from "../calendar/calendar";
import { buildCalendarDays } from "../calendar/calendar-days";
import { addMonths, type DateRange } from "../calendar/calendar-range";
import { calculatePlanCompliance, type PlanCompliance } from "../sessions/plan-compliance";
import { addDays, type LocalDate, startOfWeek } from "../shared/local-date";
import { type PersonalRecord, personalRecords } from "./records";
import { periodOf, previousPeriod, type ReportKind } from "./report-period";
import { type PaceTrend, paceTrends, type StrengthTrend, strengthTrends } from "./trends";
import { accumulateTime, effortByWeek, type SportVolume, volumeBySport, type WeekEffort, within } from "./volume";

const TREND_MONTHS = 6;
const RECORD_MONTHS = 12;
/** A week alone says little about the effort. */
const MIN_EFFORT_WEEKS = 8;

export interface MissedReason {
  readonly reason: OutcomeReason | null;
  readonly count: number;
}

export interface TrainingReport {
  readonly kind: ReportKind;
  readonly range: DateRange;
  readonly previousRange: DateRange;
  readonly sessions: number;
  readonly durationS: number;
  /** Workouts without time: the hours are a little short. */
  readonly sessionsWithoutTime: number;
  readonly compliance: PlanCompliance;
  readonly daysAway: number;
  /** Seconds trained since the start, day by day. The current one stops today. */
  readonly accumulated: { readonly current: readonly number[]; readonly previous: readonly number[] };
  /** Positions of the days away in `accumulated`, from 0. */
  readonly awayDays: readonly number[];
  readonly sports: readonly SportVolume[];
  readonly weeks: readonly WeekEffort[];
  readonly missedReasons: readonly MissedReason[];
  /** Of the last months, not only of the period: a week has no trend. */
  readonly paceTrends: readonly PaceTrend[];
  readonly strengthTrends: readonly StrengthTrend[];
  readonly records: readonly PersonalRecord[];
}

const earliest = (...days: LocalDate[]) => days.reduce((first, day) => (day < first ? day : first));

/** What has to be loaded to build the report: the period, the one before and a year of records to compare with. */
export function reportDataRange(kind: ReportKind, day: LocalDate): DateRange {
  const { from, to } = periodOf(kind, day);
  return { from: earliest(addMonths(from, -RECORD_MONTHS), previousPeriod(kind, day).from), to };
}

interface ReportInput {
  readonly kind: ReportKind;
  readonly day: LocalDate;
  readonly today: LocalDate;
  readonly data: CalendarData;
  /** The sports told by distance and time. */
  readonly isPaced: (sportId: string) => boolean;
}

export function buildTrainingReport({ kind, day, today, data, isPaced }: ReportInput): TrainingReport {
  const range = periodOf(kind, day);
  const previousRange = previousPeriod(kind, day);
  const until = earliest(range.to, today);
  const done = data.activities.filter(within(range));
  const days = until < range.from ? [] : buildCalendarDays(data, { from: range.from, to: until }, today);
  const outcomes = days.flatMap(({ date, sessions }) => sessions.map(({ status }) => ({ localDate: date, status })));
  const missed = days.flatMap(({ sessions }) => sessions).filter(({ status, isExcused }) => status === "missed" && !isExcused);

  const trendRange = { from: earliest(range.from, addMonths(range.to, 1 - TREND_MONTHS)), to: range.to };
  const recent = data.activities.filter(within(trendRange));
  const effortRange = { from: earliest(range.from, addDays(startOfWeek(range.to), -7 * (MIN_EFFORT_WEEKS - 1))), to: until };

  return {
    kind,
    range,
    previousRange,
    sessions: done.length,
    durationS: done.reduce((total, { durationS }) => total + (durationS ?? 0), 0),
    sessionsWithoutTime: done.filter(({ durationS }) => durationS === null).length,
    compliance: calculatePlanCompliance(outcomes, { periods: data.periods, restRules: data.restDays }),
    daysAway: days.filter(({ periods }) => periods.length > 0).length,
    accumulated: {
      current: accumulateTime(done, range, until),
      previous: accumulateTime(data.activities.filter(within(previousRange)), previousRange, previousRange.to),
    },
    awayDays: days.flatMap(({ periods }, index) => (periods.length > 0 ? [index] : [])),
    sports: volumeBySport(done),
    weeks: effortByWeek(data.activities, data.periods, effortRange),
    missedReasons: [...Map.groupBy(missed, ({ planned }) => planned?.outcomeReasonCategory ?? null)]
      .map(([reason, sessions]) => ({ reason, count: sessions.length }))
      .sort((a, b) => b.count - a.count),
    paceTrends: paceTrends(recent, data.goals, isPaced),
    strengthTrends: strengthTrends(recent),
    records: personalRecords(data.activities, range, isPaced),
  };
}
