import { describe, expect, it } from "vitest";
import type { LocalDate } from "../shared/local-date";
import { calculatePlanCompliance, type SessionOutcome } from "./plan-compliance";
import type { SessionStatus } from "./session-status";

const on = (localDate: string, status: SessionStatus): SessionOutcome => ({
  localDate: localDate as LocalDate,
  status,
});
const vacation = {
  periods: [{ startDate: "2026-12-21" as LocalDate, endDate: "2026-12-27" as LocalDate }],
};

describe("calculatePlanCompliance", () => {
  it("counts done as 1, partial and modified as a half, and missed as 0", () => {
    const sessions = [
      on("2026-12-14", "done"),
      on("2026-12-15", "done"),
      on("2026-12-16", "modified"),
      on("2026-12-17", "missed"),
      on("2026-12-18", "partial"),
    ];
    expect(calculatePlanCompliance(sessions, {})).toEqual({
      done: 2,
      partial: 1,
      modified: 1,
      missed: 1,
      excused: 0,
      ratio: 0.6,
    });
  });

  it("does not penalize sessions missed on exempt days", () => {
    const sessions = [on("2026-12-18", "done"), on("2026-12-22", "missed")];
    expect(calculatePlanCompliance(sessions, vacation)).toMatchObject({
      missed: 0,
      excused: 1,
      ratio: 1,
    });
  });

  it("still counts what was trained on exempt days", () => {
    const sessions = [on("2026-12-18", "missed"), on("2026-12-22", "done")];
    expect(calculatePlanCompliance(sessions, vacation)).toMatchObject({ done: 1, missed: 1, ratio: 0.5 });
  });

  it("leaves out pending and extra sessions", () => {
    const sessions = [on("2026-12-14", "done"), on("2026-12-15", "extra"), on("2026-12-30", "planned")];
    expect(calculatePlanCompliance(sessions, {}).ratio).toBe(1);
  });

  it("has no ratio, instead of 0, when nothing counts", () => {
    expect(calculatePlanCompliance([], {}).ratio).toBeNull();
    expect(calculatePlanCompliance([on("2026-12-30", "planned")], {}).ratio).toBeNull();
    expect(calculatePlanCompliance([on("2026-12-22", "missed")], vacation).ratio).toBeNull();
  });
});
