import {
  MAX_CHANGES_PER_BATCH,
  syncResponseSchema,
  type ClientChange,
  type SyncResponse,
} from "@/application/sync/client-change";
import type { Outbox, OutboxEntry } from "./outbox";

/** Sends a batch to the server. Throws when the server cannot be reached or answers with an error. */
export type SyncTransport = (changes: ClientChange[]) => Promise<SyncResponse>;

export interface FlushReport {
  applied: number;
  stale: number;
  rejected: number;
  pending: number;
  /** True when the server could not be reached; pending changes stay for the next try. */
  offline: boolean;
}

function toClientChange({ id, accountId, entity, op, recordId, payload, clientUpdatedAt }: OutboxEntry): ClientChange {
  return { id, accountId, entity, op, recordId, payload, clientUpdatedAt };
}

/**
 * Uploads the outbox in batches. Every change the server answers for leaves the
 * outbox (applied, stale or rejected: retrying a rejected change cannot fix it).
 * A failed request keeps the batch and stops, to retry when the connection returns.
 */
export class SyncEngine {
  private running: Promise<FlushReport> | undefined;

  constructor(
    private readonly outbox: Outbox,
    private readonly transport: SyncTransport,
  ) {}

  /** Concurrent calls share one run, so a burst of triggers sends each change once. */
  flush(): Promise<FlushReport> {
    this.running ??= this.run().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async run(): Promise<FlushReport> {
    const report: FlushReport = { applied: 0, stale: 0, rejected: 0, pending: 0, offline: false };

    for (;;) {
      const batch = await this.outbox.peek(MAX_CHANGES_PER_BATCH);
      if (batch.length === 0) break;

      const ids = batch.map((entry) => entry.id);
      let response: SyncResponse;
      try {
        response = syncResponseSchema.parse(await this.transport(batch.map(toClientChange)));
      } catch {
        await this.outbox.recordAttempt(ids);
        report.offline = true;
        break;
      }

      const answered = new Set<string>();
      for (const { id, result } of response.results) {
        if (!ids.includes(id)) continue;
        answered.add(id);
        report[result] += 1;
      }
      await this.outbox.remove([...answered]);
      if (answered.size < batch.length) {
        // The server skipped some changes: keep them and try again later instead of looping.
        await this.outbox.recordAttempt(ids.filter((id) => !answered.has(id)));
        break;
      }
    }

    report.pending = await this.outbox.count();
    return report;
  }
}

/** Default transport: POST /api/sync with the session cookie. */
export const fetchTransport: SyncTransport = async (changes) => {
  const response = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ changes }),
  });
  if (!response.ok) throw new Error(`sync failed with status ${response.status}`);
  return syncResponseSchema.parse(await response.json());
};
