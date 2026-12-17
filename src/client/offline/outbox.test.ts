import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Outbox } from "./outbox";

describe("Outbox", () => {
  let outbox: Outbox;

  beforeEach(async () => {
    outbox = await Outbox.open(new IDBFactory());
  });

  afterEach(() => outbox.close());

  it("keeps changes in the order they were made", async () => {
    await outbox.enqueue({ accountId: "ana", entity: "user_sports", op: "upsert", recordId: "a", payload: {} }, new Date(1000));
    await outbox.enqueue({ accountId: "ana", entity: "user_sports", op: "upsert", recordId: "b", payload: {} }, new Date(2000));

    expect((await outbox.peek(10)).map((entry) => entry.recordId)).toEqual(["a", "b"]);
  });

  it("sends a record before the ones that point to it, even when it was edited later", async () => {
    await outbox.enqueue({ accountId: "ana", entity: "planned_sessions", op: "upsert", recordId: "session", payload: {} }, new Date(1000));
    await outbox.enqueue({ accountId: "ana", entity: "calendar_periods", op: "upsert", recordId: "trip", payload: {} }, new Date(2000));

    expect((await outbox.peek(10)).map((entry) => entry.recordId)).toEqual(["trip", "session"]);
  });

  it("replaces a pending change to the same record with the newer one", async () => {
    await outbox.enqueue({ accountId: "ana", entity: "profile_preferences", op: "upsert", recordId: "me", payload: { units: "metric" } });
    const newer = await outbox.enqueue({
      accountId: "ana",
      entity: "profile_preferences",
      op: "upsert",
      recordId: "me",
      payload: { units: "imperial" },
    });

    const pending = await outbox.peek(10);
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ id: newer.id, payload: { units: "imperial" } });
  });

  it("does not merge the same record id across entities", async () => {
    await outbox.enqueue({ accountId: "ana", entity: "profile_preferences", op: "upsert", recordId: "x", payload: {} });
    await outbox.enqueue({ accountId: "ana", entity: "user_sports", op: "upsert", recordId: "x", payload: {} });

    expect(await outbox.count()).toBe(2);
  });

  it("removes confirmed changes and counts attempts on the rest", async () => {
    const first = await outbox.enqueue({ accountId: "ana", entity: "user_sports", op: "upsert", recordId: "a", payload: {} });
    const second = await outbox.enqueue({ accountId: "ana", entity: "user_sports", op: "delete", recordId: "b", payload: {} });

    await outbox.remove([first.id]);
    await outbox.recordAttempt([second.id]);

    expect(await outbox.peek(10)).toEqual([expect.objectContaining({ id: second.id, attempts: 1 })]);
  });

  it("clears everything", async () => {
    await outbox.enqueue({ accountId: "ana", entity: "user_sports", op: "upsert", recordId: "a", payload: {} });
    await outbox.clear();

    expect(await outbox.count()).toBe(0);
  });
});
