import { describe, expect, it } from "vitest";
import { calculatePace, formatPace, parsePace, type PaceUnit } from "./pace";

function formatted(distanceM: number, durationS: number, unit: PaceUnit): string | null {
  const pace = calculatePace(distanceM, durationS, unit);
  return pace && formatPace(pace);
}

describe("calculatePace", () => {
  it("matches the real goals and sessions of the paper log", () => {
    expect(formatted(10_000, 48 * 60, "km")).toBe("4:48");
    expect(formatted(21_097.5, 115 * 60, "km")).toBe("5:27");
    expect(formatted(1_900, 1_995, "100m")).toBe("1:45");
  });

  it.each([
    [null, 2700],
    [undefined, 2700],
    [7500, null],
    [7500, undefined],
    [0, 2700],
    [7500, 0],
    [-5, 2700],
    [Number.NaN, 2700],
  ])("has no pace for %s m and %s s", (distanceM, durationS) => {
    expect(calculatePace(distanceM, durationS, "km")).toBeNull();
  });
});

describe("formatPace", () => {
  it("never shows 60 seconds", () => {
    expect(formatPace({ seconds: 299.4, unit: "km" })).toBe("4:59");
    expect(formatPace({ seconds: 299.5, unit: "km" })).toBe("5:00");
    expect(formatPace({ seconds: 59.9, unit: "100m" })).toBe("1:00");
    for (let seconds = 60; seconds < 600; seconds += 0.1) {
      expect(formatPace({ seconds, unit: "km" })).not.toMatch(/:60$/);
    }
  });
});

describe("parsePace", () => {
  it.each([
    ["4:48", 288],
    ["4'48\"", 288],
    ["6'05", 365],
    ["5'", 300],
  ])("reads %j", (text, seconds) => {
    expect(parsePace(text, "km")).toEqual({ seconds, unit: "km" });
  });

  it.each(["", "4:60", "0:00", "fast", "5"])("rejects %j", (text) => {
    expect(parsePace(text, "100m")).toBeNull();
  });
});
