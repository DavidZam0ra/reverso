import { describe, expect, it } from "vitest";
import { EMPTY_CALENDAR as empty } from "@/domain/calendar/calendar";
import { applyCalendarEdit, type CalendarEdit } from "./calendar-edits";

const trip = { startDate: "2026-12-20", endDate: "2026-12-24", kind: "travel", label: "Madrid" };
const edit = (recordId: string, payload: Record<string, unknown>, op: CalendarEdit["op"] = "upsert"): CalendarEdit => ({
  entity: "calendar_periods",
  op,
  recordId,
  payload,
});

describe("applyCalendarEdit", () => {
  it("adds, replaces in place and removes", () => {
    const two = [edit("a", trip), edit("b", trip)].reduce(applyCalendarEdit, empty);
    const renamed = applyCalendarEdit(two, edit("a", { ...trip, label: "Sevilla" }));
    expect(renamed.periods.map(({ id, label }) => [id, label])).toEqual([
      ["a", "Sevilla"],
      ["b", "Madrid"],
    ]);
    expect(applyCalendarEdit(renamed, edit("a", {}, "delete")).periods.map(({ id }) => id)).toEqual(["b"]);
  });

  it("keeps the name of a removed sport", () => {
    const sport = { ...edit("a", { name: "Kitesurf", family: "water", template: "basic" }), entity: "custom_sports" as const };
    const added = applyCalendarEdit(empty, sport);
    expect(added.customSports).toEqual([{ id: "a", name: "Kitesurf", family: "water", template: "basic", isActive: true }]);
    expect(applyCalendarEdit(added, { ...sport, op: "delete" }).customSports).toMatchObject([{ name: "Kitesurf", isActive: false }]);
  });

  it("changes nothing the second time", () => {
    const once = applyCalendarEdit(empty, edit("a", trip));
    expect(applyCalendarEdit(once, edit("a", trip))).toEqual(once);
  });

  it("ignores broken edits and other entities", () => {
    expect(applyCalendarEdit(empty, edit("a", { label: "x" }))).toEqual(empty);
    expect(applyCalendarEdit(empty, { ...edit("a", trip), entity: "user_sports" })).toBe(empty);
  });
});
