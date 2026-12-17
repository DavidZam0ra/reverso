import { SYNC_ENTITIES, type ClientChange, type SyncEntity } from "@/application/sync/client-change";

const DB_NAME = "reverso-offline";
const DB_VERSION = 1;
const STORE = "outbox";
const BY_RECORD = "byRecord";

export interface OutboxEntry extends ClientChange {
  enqueuedAt: number;
  attempts: number;
}

export interface NewChange {
  accountId: string;
  entity: SyncEntity;
  op: ClientChange["op"];
  recordId: string;
  payload: Record<string, unknown>;
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function byUploadOrder(a: OutboxEntry, b: OutboxEntry): number {
  return SYNC_ENTITIES.indexOf(a.entity) - SYNC_ENTITIES.indexOf(b.entity) || a.enqueuedAt - b.enqueuedAt;
}

/**
 * Changes made on the device that the server has not confirmed yet, kept in
 * IndexedDB so they survive closing the app without coverage.
 * A newer change to the same record replaces the pending one (last edit wins).
 */
export class Outbox {
  private constructor(private readonly db: IDBDatabase) {}

  static async open(factory: IDBFactory = indexedDB): Promise<Outbox> {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: "id" });
      store.createIndex(BY_RECORD, ["entity", "recordId"], { unique: true });
    };
    return new Outbox(await promisify(request));
  }

  async enqueue(change: NewChange, now: Date = new Date()): Promise<OutboxEntry> {
    const entry: OutboxEntry = {
      ...change,
      id: crypto.randomUUID(),
      clientUpdatedAt: now.toISOString(),
      enqueuedAt: now.getTime(),
      attempts: 0,
    };
    const transaction = this.db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    const previousId = await promisify(store.index(BY_RECORD).getKey([change.entity, change.recordId]));
    if (previousId !== undefined) store.delete(previousId);
    store.add(entry);
    await transactionDone(transaction);
    return entry;
  }

  /**
   * In the order of SYNC_ENTITIES and then oldest first. By date alone, editing a planned session again
   * would send it after the activity that points to it, and the server would refuse that activity.
   */
  async peek(limit: number): Promise<OutboxEntry[]> {
    const entries = await promisify(this.db.transaction(STORE).objectStore(STORE).getAll() as IDBRequest<OutboxEntry[]>);
    return entries.sort(byUploadOrder).slice(0, limit);
  }

  async remove(ids: readonly string[]): Promise<void> {
    const transaction = this.db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    for (const id of ids) store.delete(id);
    await transactionDone(transaction);
  }

  async recordAttempt(ids: readonly string[]): Promise<void> {
    const transaction = this.db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    for (const id of ids) {
      const entry = await promisify(store.get(id) as IDBRequest<OutboxEntry | undefined>);
      if (entry) store.put({ ...entry, attempts: entry.attempts + 1 });
    }
    await transactionDone(transaction);
  }

  async count(): Promise<number> {
    return promisify(this.db.transaction(STORE).objectStore(STORE).count());
  }

  /** Drops every pending change, e.g. when the user signs out on a shared device. */
  async clear(): Promise<void> {
    const transaction = this.db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).clear();
    await transactionDone(transaction);
  }

  close(): void {
    this.db.close();
  }
}
