"use client";

import { useEffect } from "react";

/** Registers /sw.js in production builds. In development it would fight hot reload. */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // The app works without it; there is nothing useful to show the user.
    });
  }, []);
  return null;
}
