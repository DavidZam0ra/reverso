import { describe, expect, it } from "vitest";
import type { LocalDate } from "../shared/local-date";
import { calculateTrainingLoad, calculateWeeklyLoads, type SessionEffort } from "./training-load";

const MINUTE = 60;
const on = (localDate: string, effort: SessionEffort = {}) => ({
  localDate: localDate as LocalDate,
  ...effort,
});

describe("calculateTrainingLoad", () => {
  it("multiplies RPE by minutes", () => {
    expect(calculateTrainingLoad({ rpe: 4, durationS: 45 * MINUTE })).toBe(180);
    expect(calculateTrainingLoad({ rpe: 6, durationS: 90 })).toBe(9);
  });

  it.each([
    {},
    { rpe: 5 },
    { durationS: 2700 },
    { rpe: null, durationS: 2700 },
    { rpe: 5, durationS: null },
    { rpe: 5, durationS: 0 },
    { rpe: 0, durationS: 2700 },
    { rpe: 11, durationS: 2700 },
    { rpe: Number.NaN, durationS: 2700 },
  ])("is unknown, not 0, for %j", (effort) => {
    expect(calculateTrainingLoad(effort)).toBeNull();
  });
});

describe("calculateWeeklyLoads", () => {
  it("has no weeks without activities", () => {
    expect(calculateWeeklyLoads([])).toEqual([]);
  });

  it("groups from Monday to Sunday across the new year, oldest first", () => {
    const hour = { rpe: 5, durationS: 60 * MINUTE };
    const activities = [
      on("2027-01-04", hour), // Monday, next week
      on("2027-01-03", hour), // Sunday
      on("2026-12-28", hour), // Monday
      on("2026-12-27", hour), // Sunday, previous week
    ];
    expect(calculateWeeklyLoads(activities)).toEqual([
      { weekStart: "2026-12-21", load: 300, activitiesWithoutLoad: 0 },
      { weekStart: "2026-12-28", load: 600, activitiesWithoutLoad: 0 },
      { weekStart: "2027-01-04", load: 300, activitiesWithoutLoad: 0 },
    ]);
  });

  it("says how many activities are missing from the sum", () => {
    const activities = [on("2026-12-14", { rpe: 3, durationS: 20 * MINUTE }), on("2026-12-15", { rpe: 8 })];
    expect(calculateWeeklyLoads(activities)).toEqual([
      { weekStart: "2026-12-14", load: 60, activitiesWithoutLoad: 1 },
    ]);
  });

  it("has no load, instead of 0, when no activity has one", () => {
    expect(calculateWeeklyLoads([on("2026-12-14")])).toEqual([
      { weekStart: "2026-12-14", load: null, activitiesWithoutLoad: 1 },
    ]);
  });
});
