import type { CalendarData } from "@/domain/calendar/calendar";
import type { DateRange } from "@/domain/calendar/calendar-range";

const DB_NAME = "reverso-calendar";
/** Raise it when CalendarData changes shape: the old copy is dropped and loaded again. */
const DB_VERSION = 1;
const STORE = "snapshot";
/** One copy per device, so the next person to sign in replaces the previous one. */
const KEY = "current";

export interface CalendarSnapshot {
  readonly accountId: string;
  /** When the server read the data, by its clock: two copies can be compared. */
  readonly loadedAt: string;
  readonly range: DateRange;
  /** What the server sent, plus the edits made on this device since then. */
  readonly data: CalendarData;
}

async function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE);
      db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => void,
  factory: IDBFactory = indexedDB,
): Promise<void> {
  const db = await open(factory);
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      transaction.oncomplete = () => resolve();
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
      action(transaction.objectStore(STORE));
    });
  } finally {
    db.close();
  }
}

export async function readCalendarSnapshot(accountId: string, factory?: IDBFactory): Promise<CalendarSnapshot | null> {
  let saved: CalendarSnapshot | undefined;
  await run("readonly", (store) => {
    const request = store.get(KEY) as IDBRequest<CalendarSnapshot | undefined>;
    request.onsuccess = () => (saved = request.result);
  }, factory);
  return saved?.accountId === accountId ? saved : null;
}

export async function saveCalendarSnapshot(snapshot: CalendarSnapshot, factory?: IDBFactory): Promise<void> {
  await run("readwrite", (store) => store.put(snapshot, KEY), factory);
}

/** Read and write in one transaction, so two quick edits do not lose each other. */
export async function updateCalendarSnapshot(
  accountId: string,
  change: (data: CalendarData) => CalendarData,
  factory?: IDBFactory,
): Promise<void> {
  await run("readwrite", (store) => {
    const request = store.get(KEY) as IDBRequest<CalendarSnapshot | undefined>;
    request.onsuccess = () => {
      const saved = request.result;
      if (saved?.accountId === accountId) store.put({ ...saved, data: change(saved.data) }, KEY);
    };
  }, factory);
}

export async function clearCalendarSnapshot(factory?: IDBFactory): Promise<void> {
  await run("readwrite", (store) => store.clear(), factory);
}
