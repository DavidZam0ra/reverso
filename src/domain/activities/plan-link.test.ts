import { describe, expect, it } from "vitest";
import type { PlannedBlock, PlannedSession } from "../calendar/calendar";
import { deriveSessionStatus } from "../sessions/session-status";
import type { LocalDate } from "../shared/local-date";
import { countReps } from "./activity";
import { activityAsPlanned, matchPlan, openPlansOf } from "./plan-link";

const DAY = "2026-12-17" as LocalDate;
const block = (extra: Partial<PlannedBlock>): PlannedBlock => ({
  label: null,
  reps: null,
  distanceM: null,
  durationS: null,
  paceSPerKm: null,
  restS: null,
  ...extra,
});
const plan = (id: string, extra: Partial<PlannedSession> = {}): PlannedSession => ({
  id,
  localDate: DAY,
  sportId: "run",
  title: "Series",
  blocks: [],
  targetDurationS: null,
  targetDistanceM: 8000,
  targetPaceSPerKm: null,
  notes: null,
  goalId: null,
  outcomeOverride: null,
  outcomeReason: null,
  outcomeReasonCategory: null,
  ...extra,
});

describe("activityAsPlanned", () => {
  it("copies the plan without making up times", () => {
    const blocks = [
      block({ label: "Calentamiento" }),
      block({ reps: 5, distanceM: 1000, paceSPerKm: 285, restS: 90 }),
      block({ distanceM: 2000 }),
    ];
    const done = activityAsPlanned(plan("a", { blocks }), "Europe/Madrid");
    expect(done).toMatchObject({ plannedSessionId: "a", distanceM: 8000, durationS: null });
    expect(done.blocks.map(({ reps }) => reps.length)).toEqual([0, 5, 1]);
    expect(done.blocks[1]?.reps[0]).toEqual({ distanceM: 1000, durationS: null, avgHr: null });
  });

  it("is done, also with stretches around the series", () => {
    const session = plan("a", { blocks: [block({ reps: 1, distanceM: 2000 }), block({ reps: 5, distanceM: 1000 })] });
    const done = activityAsPlanned(session, "Europe/Madrid");
    const status = deriveSessionStatus(
      { planned: { ...session, targetReps: 5 }, activities: [{ ...done, reps: countReps(done.blocks) }] },
      DAY,
    );
    expect(status).toBe("done");
  });

  it("does not make a split of each of a thousand jumps", () => {
    const { blocks } = activityAsPlanned(plan("a", { blocks: [block({ reps: 1000 })] }), "Europe/Madrid");
    expect(blocks).toEqual([{ label: "1000 repeticiones", restS: null, reps: [] }]);
  });
});

describe("matching an activity with the plan", () => {
  const sessions = [plan("a"), plan("b"), plan("swim", { sportId: "swim" }), plan("later", { localDate: "2026-12-18" as LocalDate })];
  const activities = [{ id: "x", plannedSessionId: "a" }];

  it("takes the first free plan of the same day and sport", () => {
    expect(matchPlan({ localDate: DAY, sportId: "run" }, { sessions, activities })?.id).toBe("b");
    expect(matchPlan({ localDate: DAY, sportId: "golf" }, { sessions, activities })).toBeNull();
  });

  it("keeps the plan of the activity being edited", () => {
    expect(openPlansOf(DAY, { sessions, activities }, "x").map(({ id }) => id)).toEqual(["a", "b", "swim"]);
  });
});
