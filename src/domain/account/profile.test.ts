import { describe, expect, it } from "vitest";
import { coachUsagePercent, quotaMonthStart } from "./coach-usage";
import { isTimeZone } from "./time-zone";

describe("isTimeZone", () => {
  it.each(["Europe/Madrid", "America/Argentina/Buenos_Aires", "UTC"])("accepts %s", (zone) => {
    expect(isTimeZone(zone)).toBe(true);
  });

  it.each(["", "+01:00", "Europe/Nowhere", "Europe/Madrid'; --"])("refuses %j", (zone) => {
    expect(isTimeZone(zone)).toBe(false);
  });
});

describe("coachUsagePercent", () => {
  const usage = { planName: "Gratis", usedTokens: 0, usedRequests: 0, quotaTokens: 1000, quotaRequests: 10 };

  it("takes the limit that is closest to running out", () => {
    expect(coachUsagePercent({ ...usage, usedTokens: 100, usedRequests: 4 })).toBe(40);
    expect(coachUsagePercent({ ...usage, usedTokens: 900, usedRequests: 4 })).toBe(90);
  });

  it("never goes over 100, and a plan without quota has nothing left", () => {
    expect(coachUsagePercent({ ...usage, usedTokens: 5000 })).toBe(100);
    expect(coachUsagePercent({ ...usage, quotaTokens: 0 })).toBe(100);
  });
});

it("quotaMonthStart uses the month in UTC", () => {
  expect(quotaMonthStart(new Date("2027-01-31T23:30:00-05:00")).toISOString()).toBe("2027-02-01T00:00:00.000Z");
});
