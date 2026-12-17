import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AmplifyAuthGateway } from "./amplify-auth-gateway";

const STATE = "amplifygen3.state=abc%3D";

function answer(body: unknown, cookies: string[] = [], status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "X-AmplifyGen3-Set-Session": JSON.stringify(cookies) } });
}

describe("sign-in with Google", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const gateway = new AmplifyAuthGateway();

  beforeEach(() => {
    vi.stubEnv("AMPLIFY_BACKEND_URL", "https://backend.example");
    vi.stubEnv("AMPLIFY_BACKEND_PUBLISHABLE_KEY", "key");
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("is offered only when the backend has it", async () => {
    fetchMock.mockResolvedValueOnce(answer({ social: ["google"] }));
    expect(await gateway.isGoogleAvailable()).toBe(true);
    fetchMock.mockResolvedValueOnce(answer({ social: [] }));
    expect(await gateway.isGoogleAvailable()).toBe(false);
    fetchMock.mockRejectedValueOnce(new TypeError("down"));
    expect(await gateway.isGoogleAvailable()).toBe(false);
    vi.stubEnv("AMPLIFY_BACKEND_URL", undefined);
    expect(await gateway.isGoogleAvailable()).toBe(false);
  });

  it("starts at Google and keeps the state of the flow", async () => {
    const url = "https://accounts.google.com/o/oauth2/auth?client_id=1";
    fetchMock.mockResolvedValueOnce(answer({ url }, ["amplifygen3.other=1; Path=/", `${STATE}; Path=/; HttpOnly`]));

    expect(await gateway.startGoogleSignIn("https://app.example")).toEqual({ ok: true, value: { url, state: STATE } });

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as unknown;
    expect(body).toEqual({
      provider: "google",
      callbackURL: "https://app.example/?amplifygen3_mode=token",
      amplifygen3Resume: true,
    });
  });

  it("never sends the browser to a site that is not Google", async () => {
    fetchMock.mockResolvedValueOnce(answer({ url: "https://accounts.google.com.evil.example/" }, [STATE]));
    expect(await gateway.startGoogleSignIn("https://app.example")).toMatchObject({ ok: false });
  });

  it("finishes with the state of the browser that started", async () => {
    fetchMock.mockResolvedValueOnce(
      answer({ redirectTo: "https://app.example/" }, ["__Secure-amplifygen3.session_token=s%2B1; Max-Age=60; Path=/"]),
    );

    expect(await gateway.finishGoogleSignIn("handle", STATE)).toEqual({
      ok: true,
      value: { name: "__Secure-amplifygen3.session_token", value: "s+1", maxAgeSeconds: 60 },
    });
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("X-AmplifyGen3-Session")).toBe(STATE);
  });

  it("gives no session when Google or the backend refuse", async () => {
    const session = ["amplifygen3.session_token=s; Path=/"];
    fetchMock.mockResolvedValueOnce(answer({ redirectTo: "https://app.example/?error=access_denied" }, session));
    expect(await gateway.finishGoogleSignIn("handle", STATE)).toEqual({ ok: false, failure: "invalid_token" });
    fetchMock.mockResolvedValueOnce(answer({ code: "INVALID_RESUME_HANDLE" }, [], 401));
    expect(await gateway.finishGoogleSignIn("old", STATE)).toEqual({ ok: false, failure: "invalid_token" });
  });
});
