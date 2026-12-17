import { describe, expect, it } from "vitest";
import { isSessionCookieName, parseSessionCookie, sessionCookieOptions } from "./session-cookie";

describe("parseSessionCookie", () => {
  it("skips the cleared variants a deployed backend sends first", () => {
    const lines = [
      "__Secure-amplifygen3.session_token=; Max-Age=0; Path=/",
      "__Host-amplifygen3.session_token=abc.d%2Fe%3D; Max-Age=604800; Path=/; HttpOnly; Secure",
    ];
    expect(parseSessionCookie(lines)).toEqual({
      name: "__Host-amplifygen3.session_token",
      value: "abc.d/e=",
      maxAgeSeconds: 604_800,
    });
  });

  it("finds none in a response without a session", () => {
    expect(parseSessionCookie(["amplifygen3.session_data=x; Path=/"])).toBeNull();
    expect(parseSessionCookie([])).toBeNull();
  });
});

describe("session cookie", () => {
  it("only accepts the names the backend uses", () => {
    expect(isSessionCookieName("amplifygen3.session_token")).toBe(true);
    expect(isSessionCookieName("evil-amplifygen3.session_token")).toBe(false);
  });

  it("is never readable by scripts, and is secure once deployed", () => {
    expect(sessionCookieOptions("__Host-amplifygen3.session_token", 60)).toMatchObject({ httpOnly: true, secure: true });
  });
});
