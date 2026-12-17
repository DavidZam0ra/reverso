import { describe, expect, it } from "vitest";
import type { LocalDate } from "../shared/local-date";
import { type Activity, emptyActivity, type StrengthSet } from "./activity";
import { previousSetsOf, weightChange } from "./strength-progress";

const day = (text: string) => text as LocalDate;
const set = (weightKg: number | null, exerciseId = "squat"): StrengthSet => ({ exerciseId, reps: 8, weightKg, durationS: null, rpe: null, restS: null });
const gym = (date: string, ...sets: StrengthSet[]): Activity => ({
  id: date,
  ...emptyActivity({ localDate: day(date), sportId: "gym", timezone: "Europe/Madrid", source: "manual" }),
  sets,
});

describe("previousSetsOf", () => {
  const activities = [gym("2026-12-01", set(60)), gym("2026-12-08", set(62.5), set(40, "bench")), gym("2026-12-10", set(45, "bench")), gym("2026-12-15", set(65))];

  it("takes the last day with that exercise, not the last day at the gym", () => {
    expect(previousSetsOf("squat", day("2026-12-15"), activities)).toEqual({ date: "2026-12-08", sets: [set(62.5)] });
  });

  it("has nothing the first time", () => {
    expect(previousSetsOf("squat", day("2026-12-01"), activities)).toBeNull();
    expect(previousSetsOf("deadlift", day("2026-12-15"), activities)).toBeNull();
  });
});

describe("weightChange", () => {
  it("compares the heaviest sets", () => {
    expect(weightChange([set(65), set(60)], [set(62.5), set(50)])).toBe(2.5);
    expect(weightChange([set(60)], [set(62.5)])).toBe(-2.5);
  });

  it("says nothing without weights", () => {
    expect(weightChange([set(null)], [set(60)])).toBeNull();
    expect(weightChange([set(60)], [set(null)])).toBeNull();
  });
});
