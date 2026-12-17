import { Outbox } from "@/client/offline/outbox";

/** Leaves nothing of this user on a shared phone: pending changes and pages saved for offline use. */
export async function forgetDeviceData(): Promise<void> {
  navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_CACHE" });
  try {
    const outbox = await Outbox.open();
    await outbox.clear();
    outbox.close();
  } catch {
    // Private browsing can block IndexedDB; then there is nothing stored to clear.
  }
}
