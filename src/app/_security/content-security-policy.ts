interface CspOptions {
  nonce: string;
  isDevelopment: boolean;
  /** Origin of the Amplify backend (auth and data API), reached from the browser. */
  backendOrigin?: string;
}

/**
 * Builds a strict, nonce-based Content-Security-Policy header value.
 * `'unsafe-eval'` is only added in development, where React needs it.
 */
export function buildContentSecurityPolicy({
  nonce,
  isDevelopment,
  backendOrigin,
}: CspOptions): string {
  const connectSources = ["'self'", backendOrigin].filter(Boolean).join(" ");
  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    isDevelopment ? "'unsafe-eval'" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    // Next's dev overlay injects inline styles; a nonce would disable 'unsafe-inline', so dev drops it.
    isDevelopment ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src ${connectSources}`,
    "media-src 'self' blob:",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    isDevelopment ? "" : "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");
}

/** Returns the origin of a URL, or undefined when the value is missing or invalid. */
export function toOrigin(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
}
