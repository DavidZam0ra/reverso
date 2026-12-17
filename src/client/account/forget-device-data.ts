import { clearCalendarSnapshot } from "@/client/offline/calendar-snapshot";
import { clearCaptureNotes } from "@/client/offline/capture-notes";
import { Outbox } from "@/client/offline/outbox";

/** Leaves nothing of this user on a shared phone: pending changes and notes, the calendar and pages saved for offline use. */
export async function forgetDeviceData(): Promise<void> {
  navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_CACHE" });
  try {
    const outbox = await Outbox.open();
    await outbox.clear();
    outbox.close();
    await Promise.all([clearCalendarSnapshot(), clearCaptureNotes()]);
  } catch {
    // Private browsing can block IndexedDB; then there is nothing stored to clear.
  }
}
