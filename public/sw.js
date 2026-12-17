/* Reverso service worker. Hand-written, no dependencies. Bump VERSION to drop old caches. */
const VERSION = "v1";
const STATIC_CACHE = `reverso-static-${VERSION}`;
const PAGES_CACHE = `reverso-pages-${VERSION}`;
const OFFLINE_URL = "/offline";
const MAX_CACHED_PAGES = 30;
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("reverso-") && key !== STATIC_CACHE && key !== PAGES_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// The app asks to forget cached pages on sign-out, so a shared phone shows nothing of the previous user.
self.addEventListener("message", (event) => {
  if (event.origin !== self.location.origin && event.origin !== "") return;
  if (event.data && event.data.type === "CLEAR_USER_CACHE") {
    event.waitUntil(caches.delete(PAGES_CACHE));
  }
  // Reached by moving inside the app, the calendar is never a navigation, so nobody has kept it yet.
  if (event.data && event.data.type === "KEEP_CALENDAR") event.waitUntil(keepPage("/calendario"));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache API answers or auth flows.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  // Build assets have content hashes in their names: cache first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  }
});

/** Keeps a page and the scripts and styles it needs, to open it without coverage. */
async function keepPage(path) {
  try {
    const response = await fetch(path, { credentials: "same-origin" });
    if (!response.ok || response.redirected || skipsDeviceCache(response)) return;
    const html = await response.clone().text();
    const assets = new Set(html.match(/\/_next\/static\/[\w./~%@()[\]-]+\.(?:js|css|woff2)/g) ?? []);
    await Promise.all([...assets].map((asset) => cacheFirst(new Request(asset)).catch(() => undefined)));
    const cache = await caches.open(PAGES_CACHE);
    await cache.put(new Request(new URL(path, self.location.origin)), response);
  } catch {
    // Without coverage there is nothing to keep; the next visit tries again.
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const response = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
    // Only plain successful pages: no redirects (sign-in) and nothing the server opts out.
    // Next marks every dynamic page "no-store", so that header cannot be the signal.
    if (response.ok && !response.redirected && !skipsDeviceCache(response)) {
      await cache.put(request, response.clone());
      await trimCache(cache, MAX_CACHED_PAGES);
    }
    return response;
  } catch {
    return (await cache.match(request)) || (await cache.match(OFFLINE_URL)) || Response.error();
  }
}

function skipsDeviceCache(response) {
  return response.headers.get("X-Reverso-SW-Cache") === "skip";
}

function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function trimCache(cache, maxEntries) {
  const keys = await cache.keys();
  const excess = keys.filter((key) => new URL(key.url).pathname !== OFFLINE_URL).slice(0, -maxEntries);
  await Promise.all(excess.map((key) => cache.delete(key)));
}
