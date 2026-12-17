import { describe, expect, it } from "vitest";
import type { LocalDate } from "../shared/local-date";
import { type Activity, emptyActivity } from "../activities/activity";
import type { CalendarData, PlannedSession } from "./calendar";
import { buildCalendarDays, summarizeDays } from "./calendar-days";

const day = (text: string) => text as LocalDate;
const TODAY = day("2026-12-17");
const WEEK = { from: day("2026-12-14"), to: day("2026-12-20") };

const planned = (id: string, localDate: string, extra: Partial<PlannedSession> = {}): PlannedSession => ({
  id,
  localDate: day(localDate),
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
  ...extra,
});
const activity = (id: string, localDate: string, extra: Partial<Activity> = {}): Activity => ({
  id,
  ...emptyActivity({ localDate: day(localDate), sportId: "run", timezone: "Europe/Madrid", source: "manual" }),
  ...extra,
});
const build = (data: Partial<CalendarData>) =>
  buildCalendarDays({ sessions: [], activities: [], periods: [], restDays: [], ...data }, WEEK, TODAY);
const statusesOf = (data: Partial<CalendarData>) =>
  build(data).flatMap(({ sessions }) => sessions.map(({ id, status }) => [id, status]));

describe("buildCalendarDays", () => {
  it("gives every day, also without sessions", () => {
    expect(build({}).map(({ date }) => date)).toHaveLength(7);
  });

  it("shows plan and reality as one session, on the planned day", () => {
    const sessions = [planned("a", "2026-12-14"), planned("b", "2026-12-15"), planned("c", "2026-12-18")];
    const activities = [
      activity("x", "2026-12-14", { plannedSessionId: "a" }),
      activity("y", "2026-12-16"),
    ];
    expect(statusesOf({ sessions, activities })).toEqual([
      ["a", "done"],
      ["b", "missed"],
      ["y", "extra"],
      ["c", "planned"],
    ]);
  });

  it("keeps what was done when its plan is deleted", () => {
    expect(statusesOf({ activities: [activity("x", "2026-12-14", { plannedSessionId: "gone" })] })).toEqual([["x", "extra"]]);
  });

  it("compares the repetitions of the plan with the real ones", () => {
    const split = { distanceM: 1000, durationS: 285, avgHr: null };
    const block = { label: null, reps: 5, distanceM: 1000, durationS: null, paceSPerKm: null, restS: null };
    const sessions = [planned("a", "2026-12-14", { blocks: [block] })];
    const activities = [activity("x", "2026-12-14", { plannedSessionId: "a", blocks: [{ label: null, restS: 90, reps: Array(4).fill(split) }] })];
    expect(statusesOf({ sessions, activities })).toEqual([["a", "partial"]]);
  });

  it("marks time away and rest on their days only", () => {
    const days = build({
      periods: [{ id: "p", kind: "travel", label: "Madrid", startDate: day("2026-12-15"), endDate: day("2026-12-16") }],
      restDays: [{ id: "r", kind: "rest", weekdays: [5], validFrom: day("2026-01-01"), validTo: null }],
    });
    expect(days.filter(({ periods }) => periods.length > 0).map(({ date }) => date)).toEqual(["2026-12-15", "2026-12-16"]);
    expect(days.filter(({ restDays }) => restDays.length > 0).map(({ date }) => date)).toEqual(["2026-12-18"]);
  });
});

describe("summarizeDays", () => {
  it("does not count as missed what was planned while away", () => {
    const days = build({
      sessions: [planned("a", "2026-12-14"), planned("b", "2026-12-15")],
      activities: [activity("x", "2026-12-16")],
      periods: [{ id: "p", kind: "vacation", label: null, startDate: day("2026-12-15"), endDate: day("2026-12-16") }],
    });
    expect(summarizeDays(days)).toEqual({ done: 1, partial: 0, modified: 0, missed: 1, daysAway: 2 });
  });
});
