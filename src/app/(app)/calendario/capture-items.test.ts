import { describe, expect, it } from "vitest";
import type { CapturedSeries, CapturedSession } from "@/application/capture/captured-session";
import { RECORD_PAYLOADS } from "@/application/sync/record-payloads";
import { type CalendarData, EMPTY_CALENDAR, type PlannedSession } from "@/domain/calendar/calendar";
import type { LocalDate } from "@/domain/shared/local-date";
import { itemEdits, toCaptureItems, withSport } from "./capture-items";

const DAY = "2026-11-02" as LocalDate;
const RUN = "0f8fad5b-d9cb-469f-a165-70867728950e";
const SWIM = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const SQUAT = { id: "16fd2706-8baf-433b-82eb-8c7fada847da", name: "Sentadilla" };

const captured = (changes: Partial<CapturedSession>): CapturedSession => ({
  status: "done",
  localDate: DAY,
  sportId: RUN,
  isAsPlanned: false,
  title: null,
  distanceM: null,
  durationS: null,
  paceSPerKm: null,
  elevationGainM: null,
  avgHr: null,
  maxHr: null,
  rpe: null,
  feeling: null,
  notes: null,
  missedReason: null,
  series: [],
  exercises: [],
  ...changes,
});

const series = (changes: Partial<CapturedSeries>): CapturedSeries => ({
  label: null,
  reps: null,
  distanceM: null,
  timesS: [],
  paceSPerKm: null,
  restS: null,
  ...changes,
});

const plan = (changes: Partial<PlannedSession> = {}): PlannedSession => ({
  id: "3d813cbb-47fb-42ba-91df-831e1593ac29",
  localDate: DAY,
  sportId: RUN,
  title: "Rodaje",
  blocks: [],
  targetDurationS: 2700,
  targetDistanceM: null,
  targetPaceSPerKm: null,
  notes: null,
  goalId: null,
  outcomeOverride: null,
  outcomeReason: null,
  outcomeReasonCategory: null,
  ...changes,
});

const itemsOf = (sessions: CapturedSession[], data: Partial<CalendarData> = {}) =>
  toCaptureItems(sessions, { data: { ...EMPTY_CALENDAR, ...data }, exercises: [SQUAT], timeZone: "Europe/Madrid", source: "voice" });

describe("toCaptureItems", () => {
  it("joins what was done with the plan of that day and sport", () => {
    const [item] = itemsOf([captured({ distanceM: 16_000, paceSPerKm: 365 })], { sessions: [plan()] });
    expect(item).toMatchObject({
      kind: "done",
      activity: { plannedSessionId: plan().id, distanceM: 16_000, durationS: 5840, source: "voice" },
    });
  });

  it("does not give one plan to two sessions of the note", () => {
    const items = itemsOf([captured({}), captured({})], { sessions: [plan()] });
    expect(items.map((item) => item.kind === "done" && item.activity.plannedSessionId)).toEqual([plan().id, null]);
  });

  it("takes the amounts of the plan when it was done as planned", () => {
    const [item] = itemsOf([captured({ sportId: null, isAsPlanned: true, rpe: 6 })], { sessions: [plan()] });
    expect(item).toMatchObject({ kind: "done", activity: { sportId: RUN, title: "Rodaje", durationS: 2700, rpe: 6 } });
  });

  it("does not guess a sport from a session that was not done", () => {
    const [item] = itemsOf([captured({ sportId: null })], { sessions: [plan({ outcomeOverride: "missed" })] });
    expect(item).toMatchObject({ kind: "done", activity: { sportId: "", plannedSessionId: null } });
  });

  it("gives every repetition its time, or the one of the pace", () => {
    const [item] = itemsOf([
      captured({
        series: [
          series({ reps: 3, distanceM: 1000, timesS: [289, 285] }),
          series({ reps: 2, distanceM: 100, paceSPerKm: 980 }),
          series({ reps: 500, label: null }),
          series({ label: "Calentamiento" }),
        ],
      }),
    ]);
    const blocks = item?.kind === "done" ? item.activity.blocks : [];
    expect(blocks.map(({ label, reps }) => [label, reps.map(({ durationS }) => durationS)])).toEqual([
      [null, [289, 285, null]],
      [null, [98, 98]],
      ["500 repeticiones", []],
      ["Calentamiento", []],
    ]);
  });

  it("uses the exercises there are and creates the new ones once", () => {
    const set = { reps: 8, weightKg: 60, durationS: null };
    const items = itemsOf([
      captured({ exercises: [{ name: "sentadilla", sets: [set, set] }, { name: "Remo raro", sets: [set] }, { name: "remo raro", sets: [set] }] }),
    ]);
    const [item] = items;
    if (item?.kind !== "done") throw new Error("expected a workout");
    expect(item.created.map(({ name }) => name)).toEqual(["Remo raro"]);
    const [created] = item.created;
    expect(item.activity.sets.map(({ exerciseId }) => exerciseId)).toEqual([SQUAT.id, SQUAT.id, created?.id, created?.id]);
    const edits = itemEdits(item, EMPTY_CALENDAR);
    expect(edits.map(({ entity }) => entity)).toEqual(["strength_exercises", "activities"]);
    expect(RECORD_PAYLOADS.activities.safeParse(edits[1]?.payload).success).toBe(true);
  });

  it("marks the plan as missed with the reason, or notes a new one", () => {
    const missed = captured({ status: "missed", missedReason: "work", notes: "mucho trabajo" });
    const [known] = itemsOf([missed], { sessions: [plan()] });
    expect(known).toMatchObject({ kind: "missed", plan: { ...plan(), outcomeOverride: "missed", outcomeReason: "mucho trabajo", outcomeReasonCategory: "work" } });
    const [fresh] = itemsOf([{ ...missed, sportId: SWIM }], { sessions: [plan()] });
    expect(fresh).toMatchObject({ kind: "missed", plan: { sportId: SWIM, title: null, outcomeOverride: "missed" } });
    expect(fresh && RECORD_PAYLOADS.planned_sessions.safeParse(itemEdits(fresh, EMPTY_CALENDAR)[0]?.payload).success).toBe(true);
  });

  it("plans series and strength", () => {
    const [item] = itemsOf([
      captured({
        status: "planned",
        series: [series({ reps: 4, distanceM: 1000, paceSPerKm: 285 })],
        exercises: [{ name: "Sentadilla", sets: Array.from({ length: 4 }, () => ({ reps: 8, weightKg: 62.5, durationS: null })) }],
      }),
    ]);
    expect(item).toMatchObject({
      kind: "planned",
      plan: { blocks: [{ reps: 4, distanceM: 1000, paceSPerKm: 285 }, { label: "Sentadilla 4 × 8 a 62,5 kg" }] },
    });
  });
});

it("finds the plan once the user says the sport", () => {
  const data = { ...EMPTY_CALENDAR, sessions: [plan(), plan({ id: "a3bb189e-8bf9-4c8d-9b0a-2e0c8b4c1a11", sportId: SWIM })] };
  const [item] = itemsOf([captured({ sportId: null })], data);
  expect(item).toMatchObject({ activity: { sportId: "", plannedSessionId: null } });
  expect(item && withSport(item, SWIM, data)).toMatchObject({ activity: { sportId: SWIM, plannedSessionId: data.sessions[1]?.id } });
});

it("is no longer missed once it is done", () => {
  const data = { ...EMPTY_CALENDAR, sessions: [plan({ outcomeOverride: "missed", outcomeReasonCategory: "work" })] };
  const [item] = itemsOf([captured({})], data);
  const [cleared] = item ? itemEdits(item, data) : [];
  expect(cleared).toMatchObject({ entity: "planned_sessions", payload: { outcomeOverride: null, outcomeReasonCategory: null } });
});
