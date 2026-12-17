import { describe, expect, it } from "vitest";
import type { LocalDate } from "../shared/local-date";
import { isExemptDay } from "./exempt-days";

const day = (text: string) => text as LocalDate;

describe("isExemptDay", () => {
  it("has no exempt days without periods or rules", () => {
    expect(isExemptDay(day("2026-12-17"), {})).toBe(false);
    expect(isExemptDay(day("2026-12-17"), { periods: [], restRules: [] })).toBe(false);
  });

  it.each([
    ["2026-09-23", false],
    ["2026-09-24", true],
    ["2026-09-30", true],
    ["2026-10-01", true],
    ["2026-10-03", true],
    ["2026-10-04", false],
  ])("with a period from 24/09 to 03/10, %s is exempt = %s", (date, expected) => {
    const periods = [{ startDate: day("2026-09-24"), endDate: day("2026-10-03") }];
    expect(isExemptDay(day(date), { periods })).toBe(expected);
  });

  it("supports periods of one day and across years", () => {
    const oneDay = { startDate: day("2028-02-29"), endDate: day("2028-02-29") };
    const newYear = { startDate: day("2026-12-30"), endDate: day("2027-01-02") };
    const periods = [oneDay, newYear];
    expect(isExemptDay(day("2028-02-29"), { periods })).toBe(true);
    expect(isExemptDay(day("2028-03-01"), { periods })).toBe(false);
    expect(isExemptDay(day("2027-01-01"), { periods })).toBe(true);
  });

  it.each([
    ["2026-11-30", false], // Monday before the rule starts
    ["2026-12-07", true], // first Monday
    ["2026-12-13", true], // Sunday
    ["2026-12-15", false], // Tuesday
    ["2026-12-28", true], // last Monday
    ["2027-01-04", false], // Monday after the rule ends
  ])("with Mondays and Sundays off from 07/12 to 28/12, %s is exempt = %s", (date, expected) => {
    const rule = { weekdays: [1, 7], validFrom: day("2026-12-07"), validTo: day("2026-12-28") };
    expect(isExemptDay(day(date), { restRules: [rule] })).toBe(expected);
  });

  it("keeps a rule without end in force, also when the clocks change", () => {
    const sundays = { weekdays: [7], validFrom: day("2026-01-01") };
    expect(isExemptDay(day("2026-03-29"), { restRules: [sundays] })).toBe(true);
    expect(isExemptDay(day("2026-10-25"), { restRules: [{ ...sundays, validTo: null }] })).toBe(true);
    expect(isExemptDay(day("2026-10-26"), { restRules: [sundays] })).toBe(false);
  });

  it("ignores a rule without weekdays", () => {
    const rule = { weekdays: [], validFrom: day("2026-01-01") };
    expect(isExemptDay(day("2026-12-14"), { restRules: [rule] })).toBe(false);
  });
});
