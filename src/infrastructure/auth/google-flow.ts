import { z } from "zod";

/**
 * Amplify's "token mode" carries its cookies in these headers, which is how a server can run the
 * Google flow for the browser. Same protocol as @aws-amplifygen3/auth-js, whose client is browser-only.
 */
export const TOKEN_MODE_HEADER = "X-AmplifyGen3-Session";
const SET_COOKIES_HEADER = "X-AmplifyGen3-Set-Session";

/** The Set-Cookie lines of a token-mode answer. */
export function tokenModeCookies(headers: Headers): string[] {
  try {
    return z.array(z.string()).parse(JSON.parse(headers.get(SET_COOKIES_HEADER) ?? "[]"));
  } catch {
    return [];
  }
}

/** The cookie that ties the flow to the browser that started it, as `name=value`. */
export function readGoogleState(setCookieLines: readonly string[]): string | null {
  const pairs = setCookieLines.map((line) => line.split(";")[0]?.trim() ?? "");
  return pairs.find((pair) => /^[^=]+\.state=./.test(pair)) ?? null;
}
