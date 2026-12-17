interface CspOptions {
  nonce: string;
  isDevelopment: boolean;
}

/**
 * Builds a strict, nonce-based Content-Security-Policy header value.
 * `'unsafe-eval'` is only added in development, where React needs it.
 */
export function buildContentSecurityPolicy({ nonce, isDevelopment }: CspOptions): string {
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
    // The browser never talks to the Amplify backend: the server does it, with the session cookie.
    "connect-src 'self'",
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
