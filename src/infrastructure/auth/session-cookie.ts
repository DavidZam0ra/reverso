import type { SessionCookie } from "@/application/ports/auth-gateway";

/** `amplifygen3.session_token` locally; with a `__Host-` or `__Secure-` prefix once deployed. */
const SESSION_COOKIE_SUFFIX = "amplifygen3.session_token";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export function isSessionCookieName(name: string): boolean {
  return ["", "__Host-", "__Secure-"].some((prefix) => name === prefix + SESSION_COOKIE_SUFFIX);
}

/** Finds the session in the backend's Set-Cookie lines, which may first clear older variants of it. */
export function parseSessionCookie(setCookieLines: readonly string[]): SessionCookie | null {
  for (const line of setCookieLines) {
    const [pair = "", ...attributes] = line.split(";");
    const separator = pair.indexOf("=");
    const name = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1);
    if (!isSessionCookieName(name) || !value) continue;
    const maxAge = attributes.find((attribute) => attribute.trim().toLowerCase().startsWith("max-age="))?.split("=")[1];
    // Decoded because Next.js encodes the value again when it sets the cookie.
    return { name, value: decodeURIComponent(value), maxAgeSeconds: Number(maxAge) || SESSION_MAX_AGE_SECONDS };
  }
  return null;
}

export function sessionCookieOptions(name: string, maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: name.startsWith("__"),
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  } as const;
}
