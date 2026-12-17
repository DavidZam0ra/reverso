let isFirstTime = true;
let keptFor: string | undefined;

/**
 * Asks the service worker to keep the calendar page. Opened directly, it is already kept; reached from
 * another screen (after signing in, for example), nobody has asked for the page itself yet.
 */
export function keepCalendarPage(accountId: string): void {
  const opened = performance.getEntriesByType("navigation")[0];
  const isAlreadyKept =
    isFirstTime &&
    opened !== undefined &&
    new URL(opened.name).pathname === "/calendario" &&
    navigator.serviceWorker?.controller != null;
  isFirstTime = false;
  if (isAlreadyKept || keptFor === accountId) return;
  keptFor = accountId;
  void navigator.serviceWorker?.ready.then(({ active }) => active?.postMessage({ type: "KEEP_CALENDAR" }));
}
