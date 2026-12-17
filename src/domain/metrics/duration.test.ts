import { describe, expect, it } from "vitest";
import { formatDuration, parseDuration } from "./duration";

describe("formatDuration", () => {
  it.each([
    [0, "0:00"],
    [59, "0:59"],
    [289, "4:49"],
    [2700, "45:00"],
    [3600, "1:00:00"],
    [8400, "2:20:00"],
    [90061, "25:01:01"],
  ])("formats %i s as %s", (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });

  it("carries the rounding instead of showing 60 seconds or 60 minutes", () => {
    expect(formatDuration(299.6)).toBe("5:00");
    expect(formatDuration(3599.5)).toBe("1:00:00");
  });
});

describe("parseDuration", () => {
  it.each([
    ["45:00", 2700],
    ["4:49", 289],
    ["1:55:00", 6900],
    ["90:00", 5400],
    ["45'", 2700],
    ["90'", 5400],
    ["4'49\"", 289],
    ["4'49", 289],
    ["4’49”", 289],
    ["4′ 49″", 289],
    ["2h20'", 8400],
    ["2h20", 8400],
    ["2h 05'", 7500],
    ["1h", 3600],
    [" 45:00 ", 2700],
  ])("reads %j as %i s", (text, expected) => {
    expect(parseDuration(text)).toBe(expected);
  });

  it.each(["", "45", "abc", "4:60", "4:5", "4'60", "1:75:00", "1h75'", "-4:00", ":30", "'", "h", "4:49:", "4'49'"])(
    "rejects %j",
    (text) => {
      expect(parseDuration(text)).toBeNull();
    },
  );

  it("reads back what formatDuration writes", () => {
    for (const seconds of [1, 59, 60, 289, 3599, 3600, 8400]) {
      expect(parseDuration(formatDuration(seconds))).toBe(seconds);
    }
  });
});
