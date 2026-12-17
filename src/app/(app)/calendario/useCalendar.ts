"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { applyCalendarEdit, type CalendarEdit } from "@/application/calendar/calendar-edits";
import {
  type CalendarSnapshot,
  readCalendarSnapshot,
  saveCalendarSnapshot,
  updateCalendarSnapshot,
} from "@/client/offline/calendar-snapshot";
import type { CalendarData } from "@/domain/calendar/calendar";
import { listPendingChanges, saveChanges } from "@/client/offline/sync";

interface CalendarSource extends CalendarSnapshot {
  /** Only the months around today are kept to open them without coverage. */
  readonly keepsCopy: boolean;
}

/**
 * The calendar with the edits of this device on top. A page saved by the service worker can be older
 * than the copy in IndexedDB, so the most recent of the two wins.
 */
export function useCalendar({ accountId, loadedAt, range, data, keepsCopy }: CalendarSource) {
  const router = useRouter();
  const [current, setCurrent] = useState({ range, data });
  const [message, setMessage] = useState("");
  const edits = useRef<CalendarEdit[]>([]);

  useEffect(() => {
    let isActive = true;
    async function open() {
      // Private browsing can block IndexedDB; then there is only what the server sent.
      const pending = await listPendingChanges().catch(() => []);
      const copy = keepsCopy ? await readCalendarSnapshot(accountId).catch(() => null) : null;
      if (!isActive) return;
      const base = copy && copy.loadedAt >= loadedAt ? copy : { accountId, loadedAt, range, data };
      const mine = pending.filter((change) => change.accountId === accountId);
      const edited = [...mine, ...edits.current].reduce<CalendarData>(applyCalendarEdit, base.data);
      setCurrent({ range: base.range, data: edited });
      if (keepsCopy) await saveCalendarSnapshot({ ...base, data: edited }).catch(() => undefined);
    }
    void open();
    return () => {
      isActive = false;
    };
  }, [accountId, loadedAt, range, data, keepsCopy]);

  /** In order: what others point to goes first. */
  async function save(changes: readonly CalendarEdit[]): Promise<void> {
    setMessage("");
    edits.current.push(...changes);
    const apply = (saved: CalendarData) => changes.reduce(applyCalendarEdit, saved);
    setCurrent((shown) => ({ ...shown, data: apply(shown.data) }));
    void updateCalendarSnapshot(accountId, apply).catch(() => undefined);
    try {
      const { stale, rejected } = await saveChanges(changes.map((edit) => ({ accountId, ...edit })));
      if (stale + rejected === 0) return;
      setMessage("Un cambio no se ha guardado porque ya había otro más reciente. Te mostramos lo que hay guardado.");
    } catch {
      setMessage("No hemos podido guardar el cambio en este dispositivo.");
    }
    edits.current = [];
    router.refresh();
  }

  return { ...current, message, save };
}
