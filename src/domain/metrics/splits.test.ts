import { describe, expect, it } from "vitest";
import { summarizeSplits } from "./splits";

const rep = (durationS: number | null, distanceM: number | null = 1000) => ({ distanceM, durationS, avgHr: null });
/** Jorge's 5×1000 of 2 November. */
const JORGE = [289, 285, 285, 281, 291].map((seconds) => rep(seconds));

describe("summarizeSplits", () => {
  it("gives the average, the best and which ones reach the target", () => {
    const summary = summarizeSplits(JORGE, 285);
    expect(Math.round(summary?.averagePaceSPerKm ?? 0)).toBe(286);
    expect(summary?.best.number).toBe(4);
    expect(summary?.splits.map(({ isOnTarget }) => isOnTarget)).toEqual([false, true, true, true, false]);
    expect(summary?.splits.map(({ level }) => level)).toEqual([0.2, 0.6, 0.6, 1, 0]);
    expect(summary?.target?.level).toBe(0.6);
  });

  it("puts the target on the scale when every split misses it", () => {
    expect(summarizeSplits([rep(300), rep(310)], 280)).toMatchObject({ target: { level: 1 }, splits: [{ level: 1 / 3 }, { level: 0 }] });
  });

  it("weighs each repetition by its distance", () => {
    const summary = summarizeSplits([rep(600, 2000), rep(200, 1000)], null);
    expect(summary).toMatchObject({ hasOneDistance: false, target: null });
    expect(summary?.averagePaceSPerKm).toBeCloseTo(266.67, 1);
  });

  it("skips what has no time and keeps the numbers", () => {
    expect(summarizeSplits([rep(null), rep(285), rep(285)], null)?.splits.map(({ number, level }) => [number, level])).toEqual([[2, 1], [3, 1]]);
  });

  it("has nothing to compare with fewer than two", () => {
    expect(summarizeSplits([], 285)).toBeNull();
    expect(summarizeSplits([rep(285), rep(180, null)], 285)).toBeNull();
  });
});
