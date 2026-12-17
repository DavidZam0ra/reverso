import type { CalendarData } from "@/domain/calendar/calendar";
import type { DateRange } from "@/domain/calendar/calendar-range";
import { DeviceStore } from "./device-store";

const copies = new DeviceStore({ name: "reverso-calendar", version: 3 });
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

export async function readCalendarSnapshot(accountId: string, factory?: IDBFactory): Promise<CalendarSnapshot | null> {
  let saved: CalendarSnapshot | undefined;
  await copies.run("readonly", (store) => {
    const request = store.get(KEY) as IDBRequest<CalendarSnapshot | undefined>;
    request.onsuccess = () => (saved = request.result);
  }, factory);
  return saved?.accountId === accountId ? saved : null;
}

export async function saveCalendarSnapshot(snapshot: CalendarSnapshot, factory?: IDBFactory): Promise<void> {
  await copies.run("readwrite", (store) => store.put(snapshot, KEY), factory);
}

/** Read and write in one transaction, so two quick edits do not lose each other. */
export async function updateCalendarSnapshot(
  accountId: string,
  change: (data: CalendarData) => CalendarData,
  factory?: IDBFactory,
): Promise<void> {
  await copies.run("readwrite", (store) => {
    const request = store.get(KEY) as IDBRequest<CalendarSnapshot | undefined>;
    request.onsuccess = () => {
      const saved = request.result;
      if (saved?.accountId === accountId) store.put({ ...saved, data: change(saved.data) }, KEY);
    };
  }, factory);
}

export async function clearCalendarSnapshot(factory?: IDBFactory): Promise<void> {
  await copies.run("readwrite", (store) => store.clear(), factory);
}
