import { describe, expect, it } from "vitest";
import { type Activity, emptyActivity } from "../activities/activity";
import type { PlannedSession } from "../calendar/calendar";
import type { LocalDate } from "../shared/local-date";
import type { Goal } from "./goal";
import { goalFor, goalProgress, goalStanding, sortGoals } from "./goal-progress";

const day = (text: string) => text as LocalDate;
const TODAY = day("2026-12-18");
let next = 0;

const goal = (changes: Partial<Goal> = {}): Goal => ({
  id: "g1",
  sportId: "run",
  name: "10K Valencia",
  eventDate: day("2027-01-10"),
  startDate: day("2026-11-01"),
  distanceM: 10_000,
  targetTimeS: 2850,
  priority: "main",
  status: "active",
  resultTimeS: null,
  milestones: [],
  ...changes,
});

const plan = (date: string, changes: Partial<PlannedSession> = {}): PlannedSession => ({
  id: `p${(next += 1)}`,
  localDate: day(date),
  sportId: "run",
  title: null,
  blocks: [],
  targetDurationS: null,
  targetDistanceM: null,
  targetPaceSPerKm: null,
  notes: null,
  goalId: "g1",
  outcomeOverride: null,
  outcomeReason: null,
  outcomeReasonCategory: null,
  ...changes,
});

const run = (date: string, changes: Partial<Activity> = {}): Activity => ({
  id: `a${(next += 1)}`,
  ...emptyActivity({ localDate: day(date), sportId: "run", timezone: "Europe/Madrid", source: "manual" }),
  ...changes,
});

const EMPTY = { sessions: [], activities: [], periods: [], restDays: [] };

describe("goalProgress", () => {
  it("counts the way covered, as in the example of the docs, without the days away", () => {
    const sessions = [
      ...["2026-12-01", "2026-12-02", "2026-12-03"].map((date) => plan(date)),
      plan("2026-12-04", { outcomeOverride: "modified" }),
      plan("2026-12-05", { outcomeOverride: "missed" }),
      plan("2026-12-10", { outcomeOverride: "missed" }),
      plan("2026-12-20"),
      plan("2026-12-21"),
      plan("2026-12-22", { goalId: null }),
    ];
    const activities = sessions.slice(0, 3).map((session) => run(session.localDate, { plannedSessionId: session.id }));
    const periods = [{ id: "t", startDate: day("2026-12-10"), endDate: day("2026-12-12"), kind: "travel" as const, label: null }];
    expect(goalProgress(goal(), { ...EMPTY, sessions, activities, periods }, TODAY)).toEqual({
      done: 3,
      partial: 1,
      missed: 1,
      excused: 1,
      pending: 2,
      // (3 + 0.5) / 7
      percent: 50,
    });
  });

  it("has no percentage without a plan", () => {
    expect(goalProgress(goal(), EMPTY, TODAY).percent).toBeNull();
  });
});

describe("goalStanding", () => {
  const progress = (done: number, missed: number) => ({ done, partial: 0, missed, excused: 0, pending: 5, percent: 0 });

  it("is behind with a milestone that passed or too much of the plan missed", () => {
    const late = goal({ milestones: [{ description: "5×1000 a 4:45", dueDate: day("2026-12-10"), isAchieved: false }] });
    expect(goalStanding(late, progress(5, 0), EMPTY, TODAY).standing).toBe("behind");
    expect(goalStanding(goal(), progress(1, 3), EMPTY, TODAY)).toEqual({ standing: "behind", reasons: [{ kind: "plan_done", percent: 25 }] });
  });

  it("is ahead when a long workout is already at the pace of the race", () => {
    const fast = { ...EMPTY, activities: [run("2026-12-12", { distanceM: 8000, durationS: 2240 }), run("2026-12-14", { distanceM: 3000, durationS: 780 })] };
    const { standing, reasons } = goalStanding(goal(), progress(9, 1), fast, TODAY);
    expect(standing).toBe("ahead");
    expect(reasons).toContainEqual({ kind: "pace", paceSPerKm: 280, targetPaceSPerKm: 285, date: "2026-12-12" });
  });

  it("is on track with the plan done and the pace still to come", () => {
    const slow = { ...EMPTY, activities: [run("2026-12-12", { distanceM: 8000, durationS: 2400 })] };
    expect(goalStanding(goal(), progress(4, 1), slow, TODAY).standing).toBe("on_track");
  });

  it("says nothing without facts", () => {
    expect(goalStanding(goal(), progress(1, 0), EMPTY, TODAY)).toEqual({ standing: "unknown", reasons: [] });
  });
});

describe("goals in order", () => {
  const goals = [
    goal({ id: "old", status: "achieved", eventDate: day("2026-06-01") }),
    goal({ id: "second", priority: "secondary", eventDate: day("2027-03-01") }),
    goal({ id: "main", eventDate: day("2027-06-01") }),
    goal({ id: "swim", sportId: "swim", priority: "secondary", eventDate: day("2027-02-01") }),
  ];

  it("puts the main one first and the finished ones last", () => {
    expect(sortGoals(goals).map(({ id }) => id)).toEqual(["main", "swim", "second", "old"]);
  });

  it("gives a new session to the goal of its sport and day", () => {
    expect(goalFor(goals, "run", TODAY)?.id).toBe("main");
    expect(goalFor(goals, "bike", TODAY)).toBeNull();
    expect(goalFor(goals, "run", day("2027-05-01"))?.id).toBe("main");
  });
});
