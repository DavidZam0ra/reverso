import { describe, expect, it } from "vitest";
import type { LocalDate } from "../shared/local-date";
import { addMonths, contains, daysOf, endOfMonth, weekOf, weeksOfMonth, windowAround } from "./calendar-range";

const day = (text: string) => text as LocalDate;

describe("calendar ranges", () => {
  it.each([
    ["2026-12-17", 1, "2027-01-01"],
    ["2026-01-31", -1, "2025-12-01"],
    ["2026-01-31", 1, "2026-02-01"],
    ["2026-05-10", -17, "2024-12-01"],
  ])("%s plus %i months is %s", (from, months, expected) => {
    expect(addMonths(day(from), months)).toBe(expected);
  });

  it("finds the last day of the month", () => {
    expect(endOfMonth(day("2028-02-03"))).toBe("2028-02-29");
    expect(endOfMonth(day("2026-12-01"))).toBe("2026-12-31");
  });

  it("shows months in whole weeks", () => {
    expect(weeksOfMonth(day("2026-11-24"))).toEqual({ from: "2026-10-26", to: "2026-12-06" });
    expect(daysOf(weeksOfMonth(day("2027-02-10")))).toHaveLength(28);
  });

  it("loads every week of the months around a day", () => {
    const window = windowAround(day("2026-12-17"), 2, 4);
    expect(window).toEqual({ from: "2026-09-28", to: "2027-05-02" });
    expect(contains(window, weeksOfMonth(day("2026-10-15")))).toBe(true);
    expect(contains(window, weeksOfMonth(day("2026-09-15")))).toBe(false);
    expect(contains(window, weekOf(day("2027-04-30")))).toBe(true);
  });
});
