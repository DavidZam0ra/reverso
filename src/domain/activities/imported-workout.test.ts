import { describe, expect, it } from "vitest";
import { type ImportedLap, type ImportedWorkout, isSameWorkout, matchSport, pickNewWorkouts, toActivity } from "./imported-workout";

const sports = [
  { id: "run", fit: { sport: "running", subSport: "generic" } },
  { id: "trail", fit: { sport: "running", subSport: "trail" } },
  { id: "mine", fit: null },
];
const lap = (kind: ImportedLap["kind"], durationS: number): ImportedLap => ({ kind, durationS, distanceM: 1000, avgHr: 160 });
const workout: ImportedWorkout = {
  externalId: "fit:1",
  sport: { sport: "running", subSport: "treadmill" },
  title: null,
  // 23:30 of the 16th in UTC is already the 17th in Madrid.
  startedAt: new Date("2026-12-16T23:30:00Z"),
  durationS: 1800.6,
  distanceM: 6000.123,
  elevationGainM: 12.4,
  avgHr: 150.6,
  maxHr: null,
  laps: [],
};
const convert = (extra: Partial<ImportedWorkout> = {}) => toActivity({ ...workout, ...extra }, { timezone: "Europe/Madrid", sports });

describe("toActivity", () => {
  it("uses the day of the user and numbers the database takes", () => {
    expect(convert()).toMatchObject({
      localDate: "2026-12-17",
      sportId: "run",
      durationS: 1801,
      distanceM: 6000.12,
      avgHr: 151,
      source: "fit_upload",
      externalId: "fit:1",
    });
    expect(convert({ startedAt: new Date(Number.NaN) })).toBeNull();
  });

  it("makes a series of a workout with rests", () => {
    const laps = [lap("warmup", 600), lap("active", 289), lap("rest", 90), lap("active", 285), lap("rest", 92), lap("cooldown", 500)];
    expect(convert({ laps })?.blocks.map(({ label, restS, reps }) => [label, restS, reps.length])).toEqual([
      ["Calentamiento", null, 1],
      [null, 92, 2],
      ["Vuelta a la calma", null, 1],
    ]);
  });

  it("leaves out laps that say nothing", () => {
    expect(convert({ laps: [lap("active", 1800)] })?.blocks).toEqual([]);
    expect(convert({ laps: Array(150).fill(lap("active", 60)) })?.blocks).toEqual([]);
  });
});

describe("matchSport", () => {
  it("prefers the exact sport and falls back to the general one", () => {
    expect(matchSport({ sport: "running", subSport: "trail" }, sports)).toBe("trail");
    expect(matchSport({ sport: "curling", subSport: "generic" }, sports)).toBeNull();
    expect(matchSport(null, sports)).toBeNull();
  });
});

describe("isSameWorkout", () => {
  const at = (startedAt: string | null, externalId: string | null = null) => ({ startedAt, externalId });
  it("compares the file and the start", () => {
    expect(isSameWorkout(at(null, "fit:1"), at(null, "fit:1"))).toBe(true);
    expect(isSameWorkout(at("2026-12-17T07:00:00Z"), at("2026-12-17T07:01:30Z"))).toBe(true);
    expect(isSameWorkout(at("2026-12-17T07:00:00Z"), at("2026-12-17T08:00:00Z"))).toBe(false);
    expect(isSameWorkout(at(null), at(null))).toBe(false);
  });
});

describe("pickNewWorkouts", () => {
  const key = (externalId: string | null, startedAt: string | null) => ({ externalId, startedAt });

  it("skips what is already there and what the file has twice", () => {
    const known = [key("garmin-1", "2025-03-01T07:00:00.000Z"), key(null, "2025-03-05T18:00:00.000Z")];
    const found = [
      key("garmin-1", "2025-03-01T07:00:00.000Z"),
      key("strava-9", "2025-03-05T18:00:40.000Z"),
      key("strava-10", "2025-03-08T07:00:00.000Z"),
      key("garmin-2", "2025-03-08T07:01:30.000Z"),
      key("garmin-3", "2025-03-08T07:05:00.000Z"),
      key("only-id", null),
    ];
    expect(pickNewWorkouts(found, known)).toEqual({
      fresh: [found[2], found[4], found[5]],
      repeated: 3,
    });
  });
});
