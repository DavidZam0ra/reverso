import { Outbox, type NewChange, type OutboxEntry } from "./outbox";
import { fetchTransport, SyncEngine, type FlushReport } from "./sync-engine";

const CHANGED_EVENT = "reverso:outbox-changed";

let shared: Promise<{ outbox: Outbox; engine: SyncEngine }> | undefined;

/** One per page, so every trigger shares the same run. */
function open() {
  shared ??= Outbox.open().then(
    (outbox) => ({ outbox, engine: new SyncEngine(outbox, fetchTransport) }),
    (error: unknown) => {
      shared = undefined;
      throw error;
    },
  );
  return shared;
}

function announce(): void {
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

export function onOutboxChange(listener: () => void): () => void {
  window.addEventListener(CHANGED_EVENT, listener);
  return () => window.removeEventListener(CHANGED_EVENT, listener);
}

export async function countPendingChanges(): Promise<number> {
  return (await open()).outbox.count();
}

export async function listPendingChanges(): Promise<OutboxEntry[]> {
  return (await open()).outbox.peek(Infinity);
}

/** Sends what is waiting. Without coverage it stays for the next time. */
export async function syncPendingChanges(): Promise<FlushReport> {
  const report = await (await open()).engine.flush();
  announce();
  return report;
}

/** Saves on the device first and then tries to upload. Throws only when the device cannot store it. */
export function saveChange(change: NewChange): Promise<FlushReport> {
  return saveChanges([change]);
}

/** Uploads them together, once all of them are on the device. */
export async function saveChanges(changes: readonly NewChange[]): Promise<FlushReport> {
  const { outbox } = await open();
  for (const change of changes) await outbox.enqueue(change);
  announce();
  const report = await syncPendingChanges();
  // A run that was already ending can miss this change.
  return report.pending > 0 && !report.offline ? syncPendingChanges() : report;
}
