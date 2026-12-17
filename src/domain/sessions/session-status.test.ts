import { describe, expect, it } from "vitest";
import type { LocalDate } from "../shared/local-date";
import {
  type ActivityFacts,
  deriveSessionStatus,
  DISTANCE_DEVIATION_TOLERANCE,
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

  it("is modified when 3×1000 are done out of 4×1000", () => {
    const plan = planned({ targetReps: 4 });
    expect(deriveSessionStatus({ planned: plan, activities: [activity({ reps: 3 })] }, TODAY)).toBe("modified");
    expect(deriveSessionStatus({ planned: plan, activities: [activity({ reps: 4 })] }, TODAY)).toBe("done");
  });

  it("tolerates distances up to the limit, in both directions", () => {
    const target = 10_000;
    const limit = target * DISTANCE_DEVIATION_TOLERANCE;
    const statusFor = (distanceM: number) =>
      deriveSessionStatus(
        { planned: planned({ targetDistanceM: target }), activities: [activity({ distanceM })] },
        TODAY,
      );
    expect(statusFor(target - limit)).toBe("done");
    expect(statusFor(target + limit)).toBe("done");
    expect(statusFor(target - limit - 1)).toBe("modified");
    expect(statusFor(target + limit + 1)).toBe("modified");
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
      expect(statusOf(first, activity({ distanceM: 9_000, reps: 2 }))).toBe("modified");
    });

    it("does not compare an amount that some part is missing", () => {
      const noDistance = activity({ reps: 2 });
      expect(statusOf(activity({ distanceM: 3_000, reps: 3 }), noDistance)).toBe("done");
      expect(statusOf(activity({ distanceM: 30_000, reps: 3 }), noDistance)).toBe("done");
    });

    it("is modified when any part is of another sport or day", () => {
      expect(statusOf(activity(), activity({ sportId: "bike" }))).toBe("modified");
      expect(statusOf(activity(), activity({ localDate: TODAY }))).toBe("modified");
    });
  });
});
