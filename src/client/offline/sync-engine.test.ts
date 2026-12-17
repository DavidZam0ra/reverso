import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_CHANGES_PER_BATCH, type ClientChange, type SyncResponse } from "@/application/sync/client-change";
import { Outbox } from "./outbox";
import { SyncEngine, type SyncTransport } from "./sync-engine";

function answerAll(result: "applied" | "stale" | "rejected"): SyncTransport {
  return async (changes: ClientChange[]): Promise<SyncResponse> => ({
    results: changes.map(({ id }) => ({ id, result })),
  });
}

async function enqueueMany(outbox: Outbox, count: number) {
  for (let index = 0; index < count; index += 1) {
    await outbox.enqueue({ accountId: "ana", entity: "user_sports", op: "upsert", recordId: `r${index}`, payload: {} }, new Date(index));
  }
}

describe("SyncEngine", () => {
  let outbox: Outbox;

  beforeEach(async () => {
    outbox = await Outbox.open(new IDBFactory());
  });

  afterEach(() => outbox.close());

  it("uploads every pending change in batches and empties the outbox", async () => {
    await enqueueMany(outbox, MAX_CHANGES_PER_BATCH + 3);
    const transport = vi.fn(answerAll("applied"));

    const report = await new SyncEngine(outbox, transport).flush();

    expect(transport).toHaveBeenCalledTimes(2);
    expect(report).toEqual({ applied: MAX_CHANGES_PER_BATCH + 3, stale: 0, rejected: 0, pending: 0, offline: false });
  });

  it("keeps changes and reports offline when the server cannot be reached", async () => {
    await enqueueMany(outbox, 2);
    const failing: SyncTransport = async () => {
      throw new TypeError("Failed to fetch");
    };

    const report = await new SyncEngine(outbox, failing).flush();

    expect(report).toMatchObject({ offline: true, pending: 2 });
    expect((await outbox.peek(10)).every((entry) => entry.attempts === 1)).toBe(true);
  });

  it("drops rejected and stale changes instead of retrying them forever", async () => {
    await enqueueMany(outbox, 1);
    expect(await new SyncEngine(outbox, answerAll("rejected")).flush()).toMatchObject({ rejected: 1, pending: 0 });

    await enqueueMany(outbox, 1);
    expect(await new SyncEngine(outbox, answerAll("stale")).flush()).toMatchObject({ stale: 1, pending: 0 });
  });

  it("keeps changes the server did not answer for and stops", async () => {
    await enqueueMany(outbox, 2);
    const answersFirstOnly: SyncTransport = async ([first]) => ({
      results: first ? [{ id: first.id, result: "applied" }] : [],
    });

    const report = await new SyncEngine(outbox, answersFirstOnly).flush();

    expect(report).toMatchObject({ applied: 1, pending: 1, offline: false });
  });

  it("treats a malformed server answer as a failed request", async () => {
    await enqueueMany(outbox, 1);
    const malformed = (async () => ({ results: [{ id: "not-a-uuid", result: "applied" }] })) as SyncTransport;

    expect(await new SyncEngine(outbox, malformed).flush()).toMatchObject({ offline: true, pending: 1 });
  });

  it("sends each change once when flush is triggered several times at once", async () => {
    await enqueueMany(outbox, 3);
    const transport = vi.fn(answerAll("applied"));
    const engine = new SyncEngine(outbox, transport);

    await Promise.all([engine.flush(), engine.flush(), engine.flush()]);

    expect(transport).toHaveBeenCalledTimes(1);
  });
});
