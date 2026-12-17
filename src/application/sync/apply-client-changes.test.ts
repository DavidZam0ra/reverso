import { describe, expect, it, vi } from "vitest";
import type { ClientChangeStore } from "@/application/ports/client-change-store";
import { applyClientChanges } from "./apply-client-changes";

const ME = "user-1";
const SPORT = "5b0f6f1e-7c1d-4b8e-9a53-0d6f7f1f2a01";

function change(extra: Record<string, unknown>) {
  return {
    id: crypto.randomUUID(),
    accountId: ME,
    entity: "user_sports",
    op: "upsert",
    recordId: SPORT,
    payload: { isPrimary: true },
    clientUpdatedAt: "2026-12-17T10:00:00.000Z",
    ...extra,
  };
}

const preferences = (payload: unknown) => change({ entity: "profile_preferences", recordId: "me", payload });

function setup() {
  const apply = vi.fn<ClientChangeStore["apply"]>(async (changes) => changes.map(({ id }) => ({ id, result: "applied" })));
  return { apply, store: { apply } };
}

describe("applyClientChanges", () => {
  it("saves valid changes of each kind", async () => {
    const { apply, store } = setup();
    const changes = [change({}), change({ op: "delete", payload: {} }), preferences({ displayName: " Ana ", timezone: "Europe/Madrid" })];

    const { results } = await applyClientChanges(store, ME, changes);

    expect(results.map(({ result }) => result)).toEqual(["applied", "applied", "applied"]);
    expect(apply.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({ sportId: SPORT, isPrimary: true, isRemoved: false }),
      expect.objectContaining({ sportId: SPORT, isPrimary: false, isRemoved: true }),
      expect.objectContaining({ displayName: "Ana", timezone: "Europe/Madrid" }),
    ]);
  });

  it.each([
    ["made by another account", change({ accountId: "user-2" })],
    ["with an owner of its own", change({ payload: { isPrimary: true, userId: "user-2" } })],
    ["with an unknown entity", change({ entity: "subscriptions" })],
    ["with a record id that is not a sport", change({ recordId: "1 or 1=1" })],
    ["with a time zone that does not exist", preferences({ displayName: null, timezone: "Mars/Base" })],
    ["that deletes the preferences", { ...preferences({}), op: "delete" }],
    ["without a valid date", change({ clientUpdatedAt: "yesterday" })],
  ])("rejects a change %s and still saves the rest", async (_, broken) => {
    const { apply, store } = setup();
    const good = change({});

    const { results } = await applyClientChanges(store, ME, [broken, good]);

    expect(results).toEqual([
      { id: broken.id, result: "rejected" },
      { id: good.id, result: "applied" },
    ]);
    expect(apply.mock.calls[0]?.[0]).toHaveLength(1);
  });

  describe("with calendar records", () => {
    const ID = "0d0f6f1e-7c1d-4b8e-9a53-0d6f7f1f2a02";
    const session = {
      localDate: "2026-12-18",
      sportId: SPORT,
      title: "  ",
      blocks: [{ label: null, reps: 5, distanceM: 1000, durationS: null, paceSPerKm: 285, restS: 90 }],
      targetDurationS: null,
      targetDistanceM: 5000,
      targetPaceSPerKm: null,
      notes: null,
      goalId: null,
      outcomeOverride: null,
      outcomeReason: null,
      outcomeReasonCategory: null,
    };
    const trip = { startDate: "2026-12-20", endDate: "2026-12-24", kind: "travel", label: "Madrid" };
    const rest = { kind: "rest", weekdays: [1], validFrom: "2026-12-14", validTo: null };
    const record = (entity: string, payload: unknown, op = "upsert") => change({ entity, recordId: ID, payload, op });

    it("saves the whole record, or its removal", async () => {
      const { apply, store } = setup();
      await applyClientChanges(store, ME, [
        record("planned_sessions", session),
        record("calendar_periods", trip),
        record("rest_rules", rest),
        record("planned_sessions", {}, "delete"),
      ]);
      expect(apply.mock.calls[0]?.[0]).toEqual([
        expect.objectContaining({ recordId: ID, record: { ...session, title: null } }),
        expect.objectContaining({ recordId: ID, record: trip }),
        expect.objectContaining({ recordId: ID, record: rest }),
        expect.objectContaining({ recordId: ID, record: null }),
      ]);
    });

    it.each([
      ["a day that does not exist", "planned_sessions", { ...session, localDate: "2026-02-30" }],
      ["another owner", "planned_sessions", { ...session, athleteId: "user-2" }],
      ["a negative distance", "planned_sessions", { ...session, targetDistanceM: -1 }],
      ["notes that are too long", "planned_sessions", { ...session, notes: "a".repeat(2001) }],
      ["an end before its start", "calendar_periods", { ...trip, endDate: "2026-12-19" }],
      ["a weekday that does not exist", "rest_rules", { ...rest, weekdays: [8] }],
      ["no weekdays", "rest_rules", { ...rest, weekdays: [] }],
    ])("rejects %s", async (_, entity, payload) => {
      const { store } = setup();
      const { results } = await applyClientChanges(store, ME, [record(entity, payload)]);
      expect(results[0]?.result).toBe("rejected");
    });
  });

  it("does not reach the store when nothing is valid", async () => {
    const { apply, store } = setup();
    await applyClientChanges(store, ME, [change({ payload: {} })]);
    expect(apply).not.toHaveBeenCalled();
  });
});
