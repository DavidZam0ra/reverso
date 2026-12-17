import { describe, expect, it } from "vitest";
import {
  addDays,
  isoWeekday,
  type LocalDate,
  localDateInTimeZone,
  parseLocalDate,
  startOfWeek,
} from "./local-date";

const day = (text: string) => text as LocalDate;

describe("parseLocalDate", () => {
  it("accepts real calendar days", () => {
    expect(parseLocalDate("2026-12-31")).toBe("2026-12-31");
  });

  it.each([
    ["2028-02-29", true],
    ["2000-02-29", true],
    ["2026-02-29", false],
    ["2100-02-29", false],
  ])("handles leap years: %s is valid = %s", (text, isValid) => {
    expect(parseLocalDate(text) !== null).toBe(isValid);
  });

  it.each(["", "2026-13-01", "2026-00-10", "2026-04-31", "2026-1-5", "31/12/2026", "2026-12-31T10:00:00Z"])(
    "rejects %j",
    (text) => {
      expect(parseLocalDate(text)).toBeNull();
    },
  );
});

describe("addDays", () => {
  it.each([
    ["2026-01-31", 1, "2026-02-01"],
    ["2026-12-31", 1, "2027-01-01"],
    ["2027-01-01", -1, "2026-12-31"],
    ["2028-02-28", 1, "2028-02-29"],
    ["2026-02-28", 1, "2026-03-01"],
    ["2026-05-05", 0, "2026-05-05"],
  ])("%s + %i = %s", (from, days, expected) => {
    expect(addDays(day(from), days)).toBe(expected);
  });

  it("never skips or repeats a day when the clocks change", () => {
    expect(addDays(day("2026-03-28"), 1)).toBe("2026-03-29");
    expect(addDays(day("2026-03-29"), 1)).toBe("2026-03-30");
    expect(addDays(day("2026-10-24"), 1)).toBe("2026-10-25");
    expect(addDays(day("2026-10-25"), 1)).toBe("2026-10-26");
  });
});

describe("isoWeekday", () => {
  it("goes from 1 on Monday to 7 on Sunday", () => {
    const monday = day("2026-12-14");
    const week = [0, 1, 2, 3, 4, 5, 6].map((offset) => isoWeekday(addDays(monday, offset)));
    expect(week).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe("startOfWeek", () => {
  it.each([
    ["2026-12-14", "2026-12-14"],
    ["2026-12-20", "2026-12-14"],
    ["2027-01-01", "2026-12-28"],
    ["2026-03-01", "2026-02-23"],
    ["2026-03-29", "2026-03-23"],
  ])("the week of %s starts on %s", (date, monday) => {
    expect(startOfWeek(day(date))).toBe(monday);
  });
});

describe("localDateInTimeZone", () => {
  it("gives the day of the user, not the UTC day", () => {
    const instant = new Date("2026-12-31T23:30:00Z");
    expect(localDateInTimeZone(instant, "UTC")).toBe("2026-12-31");
    expect(localDateInTimeZone(instant, "Europe/Madrid")).toBe("2027-01-01");
    expect(localDateInTimeZone(instant, "America/New_York")).toBe("2026-12-31");
  });

  it("follows daylight saving time", () => {
    // Madrid is UTC+1 in winter and UTC+2 in summer; the change is on 2026-03-29.
    expect(localDateInTimeZone(new Date("2026-03-28T22:30:00Z"), "Europe/Madrid")).toBe("2026-03-28");
    expect(localDateInTimeZone(new Date("2026-03-29T22:30:00Z"), "Europe/Madrid")).toBe("2026-03-30");
  });
});
