import { describe, expect, it } from "vitest";
import { type ActivityRep, emptyActivity } from "@/domain/activities/activity";
import type { LocalDate } from "@/domain/shared/local-date";
import {
  type ActivityBase,
  type ActivityDraft,
  changeSport,
  EMPTY_ACTIVITY_BLOCK,
  EMPTY_SET,
  hasActivityDetail,
  readActivityDraft,
  toActivityDraft,
} from "./activity-draft";
import { DraftError } from "./session-draft";

const SPORT = "5b0f6f1e-7c1d-4b8e-9a53-0d6f7f1f2a01";
const RUN = { family: "running", extraFields: [] } as const;
const base: ActivityBase = emptyActivity({
  localDate: "2026-12-17" as LocalDate,
  sportId: SPORT,
  timezone: "Europe/Madrid",
  source: "manual",
});
const empty = toActivityDraft(base, "running");
const read = (typed: Partial<ActivityDraft>, sport: Parameters<typeof readActivityDraft>[1] = RUN) =>
  readActivityDraft({ ...empty, ...typed }, sport, base, null);
const repsOf = (typed: Partial<typeof EMPTY_ACTIVITY_BLOCK>) => read({ blocks: [{ ...EMPTY_ACTIVITY_BLOCK, ...typed }] }).blocks[0]?.reps;
const rep = (distanceM: number | null, durationS: number | null): ActivityRep => ({ distanceM, durationS, avgHr: null });

describe("readActivityDraft", () => {
  it("needs only the sport and the day", () => {
    expect(hasActivityDetail(empty)).toBe(false);
    expect(read({})).toEqual(base);
  });

  it("reads the splits as they are written on paper", () => {
    const splits = [rep(1000, 289), rep(1000, 285), rep(1000, 281)];
    expect(repsOf({ distance: "1000", times: "4:49 4:45 4:41" })).toEqual(splits);
    expect(repsOf({ distance: "1000", times: "4'49\" | 4'45\" | 4'41\"" })).toEqual(splits);
    expect(repsOf({ distance: "1000", times: "4:49, 4:45, 4:41", reps: "3" })).toEqual(splits);
  });

  it("repeats a single value and keeps the gaps", () => {
    expect(repsOf({ reps: "3", times: "3" })).toEqual([rep(null, 180), rep(null, 180), rep(null, 180)]);
    expect(repsOf({ distance: "50 100 150" })).toEqual([rep(50, null), rep(100, null), rep(150, null)]);
    expect(repsOf({ distance: "200", times: "45 - 47" })).toEqual([rep(200, 45), rep(200, null), rep(200, 47)]);
  });

  it("reads strength sets in order, also without weight", () => {
    const sets = [{ ...EMPTY_SET, reps: "8", weight: "62,5", rest: "90" }, { ...EMPTY_SET, reps: "12", weight: "0" }];
    expect(read({ exercises: [{ exerciseId: SPORT, sets }] }).sets).toEqual([
      { exerciseId: SPORT, reps: 8, weightKg: 62.5, durationS: null, rpe: null, restS: 90 },
      { exerciseId: SPORT, reps: 12, weightKg: null, durationS: null, rpe: null, restS: null },
    ]);
  });

  it("reads only the extra fields of its sport", () => {
    const golf = { family: "other", extraFields: [{ key: "holes", type: "int", label: "Hoyos" }, { key: "is_match", type: "bool", label: "Partido" }] } as const;
    expect(read({ extra: { holes: "18", is_match: true, rounds: "3" } }, golf).extra).toEqual({ holes: 18, is_match: true });
  });

  it.each([
    ["a split", { blocks: [{ ...EMPTY_ACTIVITY_BLOCK, times: "4:49 rápido" }] }],
    ["fewer repetitions than splits", { blocks: [{ ...EMPTY_ACTIVITY_BLOCK, reps: "2", times: "4:49 4:45 4:41" }] }],
    ["half a repetition", { exercises: [{ exerciseId: SPORT, sets: [{ ...EMPTY_SET, reps: "8,5" }] }] }],
    ["an effort of 11", { exercises: [{ exerciseId: SPORT, sets: [{ ...EMPTY_SET, rpe: "11" }] }] }],
    ["a heart rate of 400", { avgHr: "400" }],
  ])("explains %s that cannot be read", (_, typed) => {
    expect(() => read(typed)).toThrow(DraftError);
  });

  it("gives back the same activity, with the decimals the form does not show", () => {
    const imported: ActivityBase = {
      ...base,
      source: "fit_upload",
      externalId: "watch-1",
      startedAt: "2026-12-17T07:00:00.000Z",
      distanceM: 8532.41,
      durationS: 2520,
      elevationGainM: 43.6,
      avgHr: 151,
      blocks: [{ label: "Vueltas", restS: null, reps: [{ distanceM: 1000.4, durationS: 289.37, avgHr: 160 }, { distanceM: 1000.1, durationS: 285.2, avgHr: 165 }] }],
      sets: [],
    };
    const draft = toActivityDraft(imported, "running");
    expect(readActivityDraft(draft, RUN, imported, null)).toEqual(imported);

    const corrected = readActivityDraft({ ...draft, blocks: [{ ...draft.blocks[0]!, times: "4:49 4:44" }] }, RUN, imported, null);
    expect(corrected.blocks[0]?.reps[1]).toEqual({ distanceM: 1000, durationS: 284, avgHr: 165 });
  });
});

describe("changeSport", () => {
  it("keeps the distance in the unit of the new sport", () => {
    const run = { ...empty, distance: "1,8" };
    expect(changeSport(run, "swim", "running", "water")).toMatchObject({ sportId: "swim", distance: "1800" });
    expect(changeSport(run, "bike", "running", "cycling").distance).toBe("1,8");
  });
});
