import { describe, expect, it } from "vitest";
import { type Activity, emptyActivity } from "../activities/activity";
import { type CalendarData, EMPTY_CALENDAR, type PlannedSession } from "../calendar/calendar";
import type { Goal } from "../goals/goal";
import type { LocalDate } from "../shared/local-date";
import { periodOf, previousPeriod, stepPeriod } from "./report-period";
import { buildTrainingReport, reportDataRange } from "./training-report";

const date = (text: string) => text as LocalDate;
const TODAY = date("2026-11-20");
let nextId = 0;

const done = (day: string, changes: Partial<Activity> = {}): Activity => ({
  id: `a${(nextId += 1)}`,
  ...emptyActivity({ localDate: date(day), sportId: "run", timezone: "Europe/Madrid", source: "manual" }),
  ...changes,
});

const planned = (day: string, changes: Partial<PlannedSession> = {}): PlannedSession => ({
  id: `p${(nextId += 1)}`,
  localDate: date(day),
  sportId: "run",
  title: null,
  blocks: [],
  targetDurationS: null,
  targetDistanceM: null,
  targetPaceSPerKm: null,
  notes: null,
  goalId: null,
  outcomeOverride: null,
  outcomeReason: null,
  outcomeReasonCategory: null,
  ...changes,
});

const series = (distanceM: number, ...times: number[]) => ({
  blocks: [{ label: null, restS: null, reps: times.map((durationS) => ({ distanceM, durationS, avgHr: null })) }],
});

const set = (weightKg: number | null) => ({ exerciseId: "squat", reps: 8, weightKg, durationS: null, rpe: null, restS: null });

const report = (data: Partial<CalendarData>, kind: "week" | "month" | "half" | "year" = "month", day = "2026-11-10") =>
  buildTrainingReport({ kind, day: date(day), today: TODAY, data: { ...EMPTY_CALENDAR, ...data }, isPaced: (id) => id !== "padel" });

describe("periods", () => {
  it.each([
    ["week", "2026-11-09", "2026-11-15", "2026-11-02"],
    ["month", "2026-11-01", "2026-11-30", "2026-10-01"],
    ["half", "2026-06-01", "2026-11-30", "2025-12-01"],
    ["year", "2026-01-01", "2026-12-31", "2025-01-01"],
  ] as const)("%s", (kind, from, to, previousFrom) => {
    const day = date("2026-11-10");
    expect(periodOf(kind, day)).toEqual({ from, to });
    expect(previousPeriod(kind, day).from).toBe(previousFrom);
    expect(periodOf(kind, stepPeriod(kind, stepPeriod(kind, day, -1), 1))).toEqual({ from, to });
  });

  it("loads a year before the period to compare the records", () => {
    expect(reportDataRange("month", date("2026-11-10"))).toEqual({ from: "2025-11-01", to: "2026-11-30" });
  });
});

describe("buildTrainingReport", () => {
  it("is empty, without invented numbers, when there is nothing", () => {
    const empty = report({});
    expect(empty).toMatchObject({ sessions: 0, durationS: 0, sports: [], missedReasons: [], paceTrends: [], records: [] });
    expect(empty.compliance.ratio).toBeNull();
    expect(empty.weeks.every(({ load }) => load === null)).toBe(true);
  });

  it("does not count time away against the plan", () => {
    const data = {
      sessions: [
        planned("2026-11-03", { id: "kept" }),
        planned("2026-11-04", { outcomeOverride: "missed", outcomeReasonCategory: "work" }),
        planned("2026-11-05"),
        planned("2026-11-12"),
        planned("2026-11-25"),
      ],
      activities: [done("2026-11-03", { plannedSessionId: "kept" })],
      periods: [{ id: "t", kind: "travel", label: "Madrid", startDate: date("2026-11-11"), endDate: date("2026-11-13") }],
    } as const;
    const { compliance, daysAway, awayDays, missedReasons } = report(data);
    expect(compliance).toMatchObject({ done: 1, missed: 2, excused: 1 });
    expect(compliance.ratio).toBeCloseTo(1 / 3);
    expect(daysAway).toBe(3);
    expect(awayDays).toEqual([10, 11, 12]);
    expect(missedReasons).toEqual([
      { reason: "work", count: 1 },
      { reason: null, count: 1 },
    ]);
  });

  it("adds up the time day by day, up to today, next to the whole month before", () => {
    const { accumulated, durationS, sessionsWithoutTime } = report({
      activities: [done("2026-11-01", { durationS: 600 }), done("2026-11-03", { durationS: 300 }), done("2026-11-03"), done("2026-10-31", { durationS: 60 })],
    });
    expect(accumulated.current.slice(0, 4)).toEqual([600, 600, 900, 900]);
    expect(accumulated.current).toHaveLength(20);
    expect([accumulated.previous.length, accumulated.previous.at(-1)]).toEqual([31, 60]);
    expect([durationS, sessionsWithoutTime]).toEqual([900, 1]);
  });

  it("follows the series of one distance, with the pace of the goal", () => {
    const goal: Goal = {
      id: "g",
      sportId: "run",
      name: "10K Valencia",
      eventDate: date("2027-01-10"),
      startDate: date("2026-10-01"),
      distanceM: 10_000,
      targetTimeS: 2880,
      priority: "main",
      status: "active",
      resultTimeS: null,
      milestones: [],
    };
    const { paceTrends } = report({
      goals: [goal],
      activities: [
        done("2026-11-02", series(1002, 289, 285)),
        done("2026-10-08", series(1000, 300, 300)),
        done("2026-11-05", { ...series(400, 90, 90), distanceM: 5000, durationS: 1800 }),
        done("2026-11-06", { sportId: "padel", distanceM: 1000, durationS: 100 }),
      ],
    });
    expect(paceTrends).toHaveLength(1);
    expect(paceTrends[0]).toMatchObject({ sportId: "run", distanceM: 1000, target: { goalName: "10K Valencia", paceSPerKm: 288 } });
    expect(paceTrends[0]?.points.map(({ date: day, value }) => [day, Math.round(value)])).toEqual([
      ["2026-10-08", 300],
      ["2026-11-02", 286],
    ]);
  });

  it("gives the best of the period and what it was before", () => {
    const { records } = report({
      activities: [
        done("2026-10-08", { ...series(1000, 285, 290), distanceM: 12_000 }),
        done("2026-11-02", { ...series(1000, 281, 291), distanceM: 8000 }),
        done("2026-11-04", { sets: [set(60), set(62.5), set(null)] }),
        done("2026-11-06", { sportId: "padel", distanceM: 3000 }),
      ],
    });
    expect(records).toEqual([
      {
        kind: "fastest",
        subjectId: "run",
        distanceM: 1000,
        best: { date: "2026-11-02", value: 281 },
        previous: { date: "2026-10-08", value: 285 },
      },
      {
        kind: "longest",
        subjectId: "run",
        distanceM: null,
        best: { date: "2026-11-02", value: 8000 },
        previous: { date: "2026-10-08", value: 12_000 },
      },
      { kind: "heaviest", subjectId: "squat", distanceM: null, best: { date: "2026-11-04", value: 62.5 }, previous: null },
    ]);
  });

  it("follows the heaviest set of each day", () => {
    const { strengthTrends } = report({
      activities: [done("2026-11-11", { sets: [set(62.5)] }), done("2026-11-04", { sets: [set(60), set(55)] }), done("2026-11-04", { sets: [set(50)] })],
    });
    expect(strengthTrends).toEqual([
      { exerciseId: "squat", points: [{ date: "2026-11-04", value: 60 }, { date: "2026-11-11", value: 62.5 }] },
    ]);
  });

  it("shows eight weeks of effort at least, and says which ones were away", () => {
    const { weeks } = report(
      {
        activities: [done("2026-11-10", { rpe: 5, durationS: 3600 }), done("2026-11-11")],
        periods: [{ id: "t", kind: "vacation", label: null, startDate: date("2026-11-02"), endDate: date("2026-11-03") }],
      },
      "week",
    );
    expect(weeks).toHaveLength(8);
    expect(weeks.at(-1)).toEqual({ weekStart: "2026-11-09", load: 300, activitiesWithoutLoad: 1, isAway: false });
    expect(weeks.at(-2)).toMatchObject({ load: null, isAway: true });
  });

  it("orders the sports by sessions", () => {
    const { sports } = report({
      activities: [done("2026-11-02", { sportId: "padel", durationS: 5400 }), done("2026-11-03", { distanceM: 5000 }), done("2026-11-04", { distanceM: 7000 })],
    });
    expect(sports).toEqual([
      { sportId: "run", sessions: 2, durationS: null, distanceM: 12_000 },
      { sportId: "padel", sessions: 1, durationS: 5400, distanceM: null },
    ]);
  });
});
