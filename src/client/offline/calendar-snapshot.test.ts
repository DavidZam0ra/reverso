import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import type { CalendarData } from "@/domain/calendar/calendar";
import type { LocalDate } from "@/domain/shared/local-date";
import {
  clearCalendarSnapshot,
  readCalendarSnapshot,
  saveCalendarSnapshot,
  updateCalendarSnapshot,
} from "./calendar-snapshot";

const empty: CalendarData = { sessions: [], activities: [], periods: [], restDays: [] };
const day = "2026-12-20" as LocalDate;
const range = { from: day, to: day };
const withTrip = (id: string) => (data: CalendarData): CalendarData => ({
  ...data,
  periods: [...data.periods, { id, kind: "travel", label: null, startDate: day, endDate: day }],
});

describe("calendar snapshot", () => {
  let factory: IDBFactory;
  beforeEach(async () => {
    factory = new IDBFactory();
    await saveCalendarSnapshot({ accountId: "ana", loadedAt: "2026-12-17T10:00:00.000Z", range, data: empty }, factory);
  });

  it("keeps two edits made at the same time", async () => {
    await Promise.all(["a", "b"].map((id) => updateCalendarSnapshot("ana", withTrip(id), factory)));
    expect((await readCalendarSnapshot("ana", factory))?.data.periods).toHaveLength(2);
  });

  it("is not shown to, nor edited by, another person on the same phone", async () => {
    await updateCalendarSnapshot("luis", withTrip("a"), factory);
    expect(await readCalendarSnapshot("luis", factory)).toBeNull();
    expect((await readCalendarSnapshot("ana", factory))?.data).toEqual(empty);
  });

  it("is forgotten when signing out", async () => {
    await clearCalendarSnapshot(factory);
    expect(await readCalendarSnapshot("ana", factory)).toBeNull();
  });
});
