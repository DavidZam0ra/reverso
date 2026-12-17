import { describe, expect, it } from "vitest";
import type { PlannedSession } from "@/domain/calendar/calendar";
import type { LocalDate } from "@/domain/shared/local-date";
import { DraftError, EMPTY_BLOCK, emptyDraft, readDraft, readDuration, readNumber, toDraft } from "./session-draft";

const SPORT = "5b0f6f1e-7c1d-4b8e-9a53-0d6f7f1f2a01";
const draft = emptyDraft("2026-12-18" as LocalDate, SPORT);

describe("readDraft", () => {
  it("needs only the sport and the day", () => {
    expect(readDraft(draft, "running", null)).toMatchObject({ sportId: SPORT, localDate: "2026-12-18", title: null, blocks: [] });
  });

  it("reads running in km and swimming in meters, per 100 m", () => {
    const typed = { ...draft, distance: "8,5", duration: "45", pace: "5:20" };
    expect(readDraft(typed, "running", null)).toMatchObject({ targetDistanceM: 8500, targetDurationS: 2700, targetPaceSPerKm: 320 });
    expect(readDraft({ ...typed, distance: "1.800", pace: "1:38" }, "water", null)).toMatchObject({
      targetDistanceM: 1800,
      targetPaceSPerKm: 980,
    });
  });

  it("keeps the series that have something", () => {
    const block = { ...EMPTY_BLOCK, reps: "5", distance: "1000", pace: "4:45", rest: "90" };
    expect(readDraft({ ...draft, blocks: [block, EMPTY_BLOCK] }, "running", null).blocks).toEqual([
      { label: null, reps: 5, distanceM: 1000, durationS: null, paceSPerKm: 285, restS: 90 },
    ]);
  });

  it.each([
    ["a distance", { distance: "ocho" }],
    ["a duration", { duration: "un rato" }],
    ["a pace", { pace: "rápido" }],
    ["a day", { localDate: "" }],
  ])("explains %s that cannot be read", (_, typed) => {
    expect(() => readDraft({ ...draft, ...typed }, "running", null)).toThrow(DraftError);
  });

  it("gives back the same session after opening and saving the form", () => {
    const session: PlannedSession = {
      id: "a",
      ...readDraft(
        { ...draft, title: "Series", distance: "8,5", duration: "1:20:00", pace: "4:45", blocks: [{ ...EMPTY_BLOCK, reps: "5", rest: "1:30" }] },
        "running",
        null,
      ),
      outcomeReason: "Lluvia",
    };
    expect({ id: "a", ...readDraft(toDraft(session, "running"), "running", session) }).toEqual(session);
  });
});

describe("reading amounts", () => {
  it("accepts comma, dot and thousands", () => {
    expect(["8,5", "8.5", "1.000", "1.500,5", ""].map((text) => readNumber(text, "x"))).toEqual([8.5, 8.5, 1000, 1500.5, null]);
    expect(() => readNumber("-3", "x")).toThrow(DraftError);
  });

  it("reads a bare number in the unit of the field", () => {
    expect([readDuration("45", "x", 60), readDuration("90", "x", 1), readDuration("1:30", "x", 60)]).toEqual([2700, 90, 90]);
  });
});
