import { describe, expect, it, vi } from "vitest";
import type { AuthGateway } from "@/application/ports/auth-gateway";
import { Authentication, AUTH_EMAIL_LIMIT, SIGN_IN_LIMIT } from "./authentication";

const credentials = { email: "ana@example.com", password: "una contraseña larga" };

function setup(allowed: boolean) {
  const gateway = {
    signUp: vi.fn(async () => ({ ok: true, value: undefined })),
    signIn: vi.fn(async () => ({ ok: true, value: { name: "s", value: "v", maxAgeSeconds: 60 } })),
    requestPasswordReset: vi.fn(async () => ({ ok: true, value: undefined })),
  } as unknown as AuthGateway;
  const rateLimiter = { allow: vi.fn(async () => allowed) };
  return { gateway, rateLimiter, authentication: new Authentication(gateway, rateLimiter) };
}

describe("Authentication", () => {
  it("counts every attempt against the account", async () => {
    const { authentication, rateLimiter } = setup(true);
    expect((await authentication.signIn(credentials, "https://app/entrar")).ok).toBe(true);
    expect((await authentication.signUp(credentials, "https://app/entrar")).ok).toBe(true);
    expect((await authentication.requestPasswordReset(credentials.email, "https://app/restablecer")).ok).toBe(true);
    expect(rateLimiter.allow.mock.calls).toEqual([
      [SIGN_IN_LIMIT, credentials.email],
      [AUTH_EMAIL_LIMIT, credentials.email],
      [AUTH_EMAIL_LIMIT, credentials.email],
    ]);
  });

  it("does not reach the backend over the limit", async () => {
    const { authentication, gateway } = setup(false);
    const refused = { ok: false, failure: "too_many_attempts" };
    expect(await authentication.signIn(credentials, "https://app/entrar")).toEqual(refused);
    expect(await authentication.signUp(credentials, "https://app/entrar")).toEqual(refused);
    expect(await authentication.requestPasswordReset(credentials.email, "https://app/restablecer")).toEqual(refused);
    expect(gateway.signIn).not.toHaveBeenCalled();
    expect(gateway.signUp).not.toHaveBeenCalled();
    expect(gateway.requestPasswordReset).not.toHaveBeenCalled();
  });
});
