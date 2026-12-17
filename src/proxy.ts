import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath, SIGN_IN_PATH } from "./app/_auth/routes";
import { buildContentSecurityPolicy } from "./app/_security/content-security-policy";
import { isSessionCookieName, SESSION_MAX_AGE_SECONDS, sessionCookieOptions } from "./infrastructure/auth/session-cookie";

/**
 * Sets the CSP and turns away requests without a session cookie. It does not check that the session
 * is valid or that the user gave consent: requireAccount() does, in every private page and action.
 */
export function proxy(request: NextRequest) {
  const session = request.cookies.getAll().find(({ name, value }) => isSessionCookieName(name) && value !== "");
  if (!session && !isPublicPath(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL(SIGN_IN_PATH, request.url));
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildContentSecurityPolicy({ nonce, isDevelopment: process.env.NODE_ENV === "development" });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  // The backend extends a session that is in use; the cookie has to last as long. Actions set their own.
  if (session && request.method === "GET") {
    response.cookies.set(session.name, session.value, sessionCookieOptions(session.name, SESSION_MAX_AGE_SECONDS));
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
