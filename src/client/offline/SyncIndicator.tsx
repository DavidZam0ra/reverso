"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { SyncPill } from "@/ui/SyncPill";
import { countPendingChanges, onOutboxChange, syncPendingChanges } from "./sync";

function subscribeToConnection(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Uploads the outbox when the app opens, comes back to the front or finds coverage, and shows what is left. */
export function SyncIndicator() {
  const isOnline = useSyncExternalStore(subscribeToConnection, () => navigator.onLine, () => true);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const refreshCount = async () => {
      // Private browsing can block IndexedDB; then nothing is waiting in it.
      const count = await countPendingChanges().catch(() => 0);
      if (isCurrent) setPending(count);
    };
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      if (navigator.onLine) syncPendingChanges().catch(() => undefined);
      else void refreshCount();
    };
    const unsubscribe = onOutboxChange(refreshCount);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      isCurrent = false;
      unsubscribe();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [isOnline]);

  return (
    <div role="status" className="mx-auto max-w-app px-lg pt-sm empty:hidden">
      <SyncPill isOnline={isOnline} pending={pending} />
    </div>
  );
}
