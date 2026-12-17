"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { SyncEntity } from "@/application/sync/client-change";
import type { NewChange } from "@/client/offline/outbox";
import { listPendingChanges, saveChange } from "@/client/offline/sync";

type LocalEdit = Pick<NewChange, "op" | "payload">;

/**
 * The edits of this device on top of what the server sent: they show at once, and also after
 * opening the app again without coverage. Keyed by record id.
 */
export function useLocalEdits(accountId: string, entity: SyncEntity) {
  const router = useRouter();
  const [edits, setEdits] = useState<Readonly<Record<string, LocalEdit>>>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    let isCurrent = true;
    listPendingChanges().then(
      (pending) => {
        if (!isCurrent) return;
        const mine = pending.filter((change) => change.accountId === accountId && change.entity === entity);
        // An edit made while this was loading is newer.
        setEdits((newer) => ({ ...Object.fromEntries(mine.map((change) => [change.recordId, change])), ...newer }));
      },
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, [accountId, entity]);

  async function save(recordId: string, edit: LocalEdit): Promise<void> {
    setMessage("");
    setEdits((current) => ({ ...current, [recordId]: edit }));
    try {
      const { stale, rejected } = await saveChange({ accountId, entity, recordId, ...edit });
      if (stale + rejected === 0) return;
      setMessage("Un cambio no se ha guardado porque ya había otro más reciente. Te mostramos lo que hay guardado.");
    } catch {
      setMessage("No hemos podido guardar el cambio en este dispositivo.");
    }
    setEdits({});
    router.refresh();
  }

  return { edits, message, save };
}
