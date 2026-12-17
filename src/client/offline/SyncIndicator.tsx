"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { SyncPill } from "@/ui/SyncPill";
import { Outbox } from "./outbox";

function subscribeToConnection(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

async function countPending(): Promise<number> {
  try {
    const outbox = await Outbox.open();
    const count = await outbox.count();
    outbox.close();
    return count;
  } catch {
    // Private browsing can block IndexedDB; then nothing is waiting in it.
    return 0;
  }
}

/** Counts the outbox when the app opens, comes back to the front or the connection changes. */
export function SyncIndicator() {
  const isOnline = useSyncExternalStore(subscribeToConnection, () => navigator.onLine, () => true);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const refresh = async () => {
      const count = await countPending();
      if (isCurrent) setPending(count);
    };
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      isCurrent = false;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [isOnline]);

  return (
    <div role="status" className="mx-auto max-w-app px-lg pt-sm empty:hidden">
      <SyncPill isOnline={isOnline} pending={pending} />
    </div>
  );
}
