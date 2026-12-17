import { describe, expect, it } from "vitest";
import type { LocalDate } from "../shared/local-date";
import {
  type ActivityFacts,
  deriveSessionStatus,
  DEVIATION_TOLERANCE,
  OUTCOME_OVERRIDES,
  type PlannedSessionFacts,
} from "./session-status";

const day = (text: string) => text as LocalDate;
const TODAY = day("2027-01-01");
const YESTERDAY = day("2026-12-31");
const TOMORROW = day("2027-01-02");

const planned = (facts: Partial<PlannedSessionFacts> = {}): PlannedSessionFacts => ({
  localDate: YESTERDAY,
  sportId: "run",
  ...facts,
});
const activity = (facts: Partial<ActivityFacts> = {}): ActivityFacts => ({
  localDate: YESTERDAY,
  sportId: "run",
  ...facts,
});

describe("deriveSessionStatus", () => {
  it("is extra when there was no plan", () => {
    expect(deriveSessionStatus({ planned: null, activities: [activity()] }, TODAY)).toBe("extra");
  });

  it.each([
    [YESTERDAY, "missed"],
    [TODAY, "planned"],
    [TOMORROW, "planned"],
  ])("without an activity, a session of %s is %s", (localDate, status) => {
    expect(deriveSessionStatus({ planned: planned({ localDate }), activities: [] }, TODAY)).toBe(status);
  });

  it("is done with only sport and day on both sides", () => {
    expect(deriveSessionStatus({ planned: planned(), activities: [activity()] }, TODAY)).toBe("done");
  });

  it("is modified on another day or with another sport", () => {
    const otherDay = activity({ localDate: TODAY });
    const otherSport = activity({ sportId: "bike" });
    expect(deriveSessionStatus({ planned: planned(), activities: [otherDay] }, TODAY)).toBe("modified");
    expect(deriveSessionStatus({ planned: planned(), activities: [otherSport] }, TODAY)).toBe("modified");
  });

  it("is partial with fewer repetitions and modified with more", () => {
    const statusFor = (reps: number) =>
      deriveSessionStatus(
        { planned: planned({ targetReps: 4 }), activities: [activity({ reps })] },
        TODAY,
      );
    expect(statusFor(3)).toBe("partial");
    expect(statusFor(4)).toBe("done");
    expect(statusFor(5)).toBe("modified");
  });

  it.each([
    ["distance", 10_000, "targetDistanceM", "distanceM"],
    ["duration", 2_700, "targetDurationS", "durationS"],
  ] as const)("tolerates a %s up to the limit, in both directions", (_, target, planKey, realKey) => {
    const limit = target * DEVIATION_TOLERANCE;
    const statusFor = (actual: number) =>
      deriveSessionStatus(
        { planned: planned({ [planKey]: target }), activities: [activity({ [realKey]: actual })] },
        TODAY,
      );
    expect(statusFor(target - limit)).toBe("done");
    expect(statusFor(target + limit)).toBe("done");
    expect(statusFor(target - limit - 1)).toBe("partial");
    expect(statusFor(target + limit + 1)).toBe("modified");
  });

  it("ignores the duration when the plan has a distance, even if the activity lacks it", () => {
    const plan = planned({ targetDistanceM: 10_000, targetDurationS: 3_000 });
    const shortTime = { durationS: 600 };
    const sameDistance = activity({ ...shortTime, distanceM: 10_000 });
    expect(deriveSessionStatus({ planned: plan, activities: [sameDistance] }, TODAY)).toBe("done");
    expect(deriveSessionStatus({ planned: plan, activities: [activity(shortTime)] }, TODAY)).toBe("done");
  });

  it("puts another sport before doing less, and doing less before the rest", () => {
    const plan = planned({ targetDistanceM: 10_000, targetReps: 5 });
    const statusFor = (facts: Partial<ActivityFacts>) =>
      deriveSessionStatus({ planned: plan, activities: [activity(facts)] }, TODAY);
    expect(statusFor({ distanceM: 5_000, sportId: "bike" })).toBe("modified");
    expect(statusFor({ distanceM: 5_000, localDate: TODAY })).toBe("partial");
    expect(statusFor({ distanceM: 15_000, reps: 3 })).toBe("partial");
  });

  it("does not treat missing detail as a deviation", () => {
    const detailedPlan = planned({ targetDistanceM: 10_000, targetReps: 5 });
    const detailedActivity = activity({ distanceM: 10_000, reps: 5 });
    expect(deriveSessionStatus({ planned: detailedPlan, activities: [activity()] }, TODAY)).toBe("done");
    expect(deriveSessionStatus({ planned: planned(), activities: [detailedActivity] }, TODAY)).toBe("done");
    const emptyDetail = activity({ distanceM: null, reps: null });
    expect(deriveSessionStatus({ planned: detailedPlan, activities: [emptyDetail] }, TODAY)).toBe("done");
  });

  it.each(OUTCOME_OVERRIDES)("lets the user force %s over any derived status", (outcomeOverride) => {
    const past = planned({ outcomeOverride });
    const future = planned({ localDate: TOMORROW, outcomeOverride });
    expect(deriveSessionStatus({ planned: past, activities: [] }, TODAY)).toBe(outcomeOverride);
    expect(deriveSessionStatus({ planned: past, activities: [activity()] }, TODAY)).toBe(outcomeOverride);
    expect(deriveSessionStatus({ planned: future, activities: [] }, TODAY)).toBe(outcomeOverride);
  });

  it("ignores an empty override", () => {
    expect(deriveSessionStatus({ planned: planned({ outcomeOverride: null }), activities: [] }, TODAY)).toBe("missed");
  });

  describe("with the workout split in several activities", () => {
    const plan = planned({ targetDistanceM: 10_000, targetReps: 5 });
    const statusOf = (...activities: ActivityFacts[]) =>
      deriveSessionStatus({ planned: plan, activities }, TODAY);

    it("adds up the parts before comparing", () => {
      const first = activity({ distanceM: 6_000, reps: 3 });
      expect(statusOf(first, activity({ distanceM: 4_000, reps: 2 }))).toBe("done");
      expect(statusOf(first, activity({ distanceM: 1_000, reps: 2 }))).toBe("partial");
      expect(statusOf(first, activity({ distanceM: 9_000, reps: 2 }))).toBe("modified");
    });

    it("does not compare a distance that some part is missing", () => {
      const noDistance = activity({ reps: 2 });
      expect(statusOf(activity({ distanceM: 3_000, reps: 3 }), noDistance)).toBe("done");
      expect(statusOf(activity({ distanceM: 30_000, reps: 3 }), noDistance)).toBe("done");
    });

    it("adds up only the parts with repetitions, such as intervals plus an easy jog", () => {
      const jog = activity({ distanceM: 2_000 });
      expect(statusOf(activity({ distanceM: 8_000, reps: 3 }), jog)).toBe("partial");
      expect(statusOf(activity({ distanceM: 8_000, reps: 5 }), jog)).toBe("done");
      expect(statusOf(activity({ distanceM: 8_000, reps: 6 }), jog)).toBe("modified");
    });

    it("does not compare the repetitions when no part has them", () => {
      const half = activity({ distanceM: 5_000 });
      expect(statusOf(half, half)).toBe("done");
      expect(statusOf(half, activity({ distanceM: 5_000, reps: 0 }))).toBe("done");
    });

    it("adds up the durations when the plan has no distance", () => {
      const byTime = planned({ targetDurationS: 2_700 });
      const statusFor = (...durations: (number | null)[]) =>
        deriveSessionStatus(
          { planned: byTime, activities: durations.map((durationS) => activity({ durationS })) },
          TODAY,
        );
      expect(statusFor(1_500, 1_200)).toBe("done");
      expect(statusFor(900, 600)).toBe("partial");
      expect(statusFor(900, null)).toBe("done");
    });

    it("is modified when any part is of another sport or day", () => {
      expect(statusOf(activity(), activity({ sportId: "bike" }))).toBe("modified");
      expect(statusOf(activity(), activity({ localDate: TODAY }))).toBe("modified");
    });
  });
});
