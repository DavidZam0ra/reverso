import { z } from "zod";
import type {
  AuthenticatedUser,
  AuthFailure,
  AuthGateway,
  AuthResult,
  Credentials,
  GoogleSignInStart,
  SessionCookie,
} from "@/application/ports/auth-gateway";
import { BACKEND_TIMEOUT_MS, readBackendConfig } from "@/infrastructure/backend-config";
import { readGoogleState, TOKEN_MODE_HEADER, tokenModeCookies } from "./google-flow";
import { parseSessionCookie } from "./session-cookie";

const FAILURE_BY_CODE: Record<string, AuthFailure> = {
  INVALID_EMAIL_OR_PASSWORD: "invalid_credentials",
  EMAIL_NOT_VERIFIED: "email_not_verified",
  INVALID_PASSWORD: "invalid_credentials",
  INVALID_RESUME_HANDLE: "invalid_token",
  INVALID_TOKEN: "invalid_token",
  TOKEN_EXPIRED: "invalid_token",
  PASSWORD_TOO_SHORT: "rejected_password",
  PASSWORD_TOO_LONG: "rejected_password",
  over_request_rate_limit: "too_many_attempts",
};

const tokenSchema = z.object({ token: z.string() });
const claimsSchema = z.object({ sub: z.string().min(1), email: z.string() });

const accountsSchema = z.array(z.object({ providerId: z.string() }));
const methodsSchema = z.object({ social: z.array(z.string()) });
const googleStartSchema = z.object({ url: z.url().refine((url) => new URL(url).origin === "https://accounts.google.com") });
const resumeSchema = z.object({ redirectTo: z.string().nullish() });

type Session = Pick<SessionCookie, "name" | "value">;

/** Amplify's auth service (Better Auth), always called from our server: the browser never sees a token. */
export class AmplifyAuthGateway implements AuthGateway {
  async signUp({ email, password }: Credentials, verifiedUrl: string): Promise<AuthResult> {
    // The backend requires a name; the one people see is profiles.display_name.
    const name = email.split("@")[0];
    return toResult(await this.post("/sign-up/email", { email, password, name, callbackURL: verifiedUrl }));
  }

  async signIn({ email, password }: Credentials, verifiedUrl: string): Promise<AuthResult<SessionCookie>> {
    const response = await this.post("/sign-in/email", { email, password, callbackURL: verifiedUrl });
    const result = await toResult(response);
    if (!result.ok) return result;
    const session = parseSessionCookie(response?.headers.getSetCookie() ?? []);
    return session ? { ok: true, value: session } : { ok: false, failure: "unavailable" };
  }

  async signOut(session: Session): Promise<void> {
    const result = await toResult(await this.post("/sign-out", {}, session));
    if (!result.ok) console.error("auth: sign-out failed", result.failure);
  }

  async authenticate(session: Session): Promise<AuthenticatedUser | null> {
    const response = await this.request("/token", { method: "GET" }, session);
    if (response?.status === 401) return null;
    if (!response?.ok) throw new Error("auth: the backend did not answer");
    const { token } = tokenSchema.parse(await response.json());
    // Not verified here: it comes straight from the backend, which verifies it again on each query.
    const payload = Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8");
    const { sub, email } = claimsSchema.parse(JSON.parse(payload));
    return { id: sub, email, accessToken: token };
  }

  async hasPassword(session: Session): Promise<boolean> {
    const response = await this.request("/list-accounts", { method: "GET" }, session);
    if (!response?.ok) throw new Error("auth: the sign-in methods could not be read");
    return accountsSchema.parse(await response.json()).some(({ providerId }) => providerId === "credential");
  }

  async confirmPassword(session: Session, password: string): Promise<AuthResult> {
    return toResult(await this.post("/verify-password", { password }, session));
  }

  async isGoogleAvailable(): Promise<boolean> {
    const response = await this.request("/methods", { method: "GET" });
    const methods = methodsSchema.safeParse(await response?.json().catch(() => null));
    return methods.success && methods.data.social.includes("google");
  }

  async startGoogleSignIn(origin: string): Promise<AuthResult<GoogleSignInStart>> {
    // Amplify only returns to the root of the app, where proxy.ts picks the answer up.
    const callbackURL = new URL("/?amplifygen3_mode=token", origin).toString();
    const body = JSON.stringify({ provider: "google", callbackURL, amplifygen3Resume: true });
    const response = await this.request("/sign-in/social", { method: "POST", body }, undefined, {
      [TOKEN_MODE_HEADER]: "",
    });
    if (!response?.ok) return failureOf(response);
    const start = googleStartSchema.safeParse(await response.json().catch(() => null));
    const state = readGoogleState(tokenModeCookies(response.headers));
    if (!start.success || !state) return { ok: false, failure: "unavailable" };
    return { ok: true, value: { url: start.data.url, state } };
  }

  async finishGoogleSignIn(handle: string, state: string): Promise<AuthResult<SessionCookie>> {
    const body = JSON.stringify({ handle });
    const response = await this.request("/token-mode/resume", { method: "POST", body }, undefined, {
      [TOKEN_MODE_HEADER]: state,
    });
    if (!response?.ok) return failureOf(response);
    const answer = resumeSchema.safeParse(await response.json().catch(() => null));
    if (!answer.success) return { ok: false, failure: "unavailable" };
    const { redirectTo } = answer.data;
    if (redirectTo && new URL(redirectTo).searchParams.has("error")) return { ok: false, failure: "invalid_token" };
    const session = parseSessionCookie(tokenModeCookies(response.headers));
    return session ? { ok: true, value: session } : { ok: false, failure: "unavailable" };
  }

  async requestPasswordReset(email: string, resetUrl: string): Promise<AuthResult> {
    return toResult(await this.post("/request-password-reset", { email, redirectTo: resetUrl }));
  }

  async resetPassword(token: string, newPassword: string): Promise<AuthResult> {
    return toResult(await this.post("/reset-password", { token, newPassword }));
  }

  private post(path: string, body: Record<string, unknown>, session?: Session) {
    return this.request(path, { method: "POST", body: JSON.stringify(body) }, session);
  }

  /** Null when the backend cannot be reached. */
  private async request(
    path: string,
    init: RequestInit,
    session?: Session,
    extraHeaders?: Record<string, string>,
  ): Promise<Response | null> {
    try {
      const { url, publishableKey } = readBackendConfig();
      return await fetch(`${url}/auth${path}`, {
        ...init,
        headers: {
          apikey: publishableKey,
          "content-type": "application/json",
          origin: new URL(url).origin,
          "x-amplifygen3-locale": "es",
          ...(session && { cookie: `${session.name}=${encodeURIComponent(session.value)}` }),
          ...extraHeaders,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
      });
    } catch (error) {
      console.error("auth: request failed", path, error instanceof Error ? error.name : "unknown");
      return null;
    }
  }
}

async function toResult(response: Response | null): Promise<AuthResult> {
  return response?.ok ? { ok: true, value: undefined } : failureOf(response);
}

async function failureOf(response: Response | null): Promise<{ readonly ok: false; readonly failure: AuthFailure }> {
  const body = (await response?.json().catch(() => null)) as unknown;
  const code = z.object({ code: z.string() }).safeParse(body).data?.code ?? "";
  const failure = FAILURE_BY_CODE[code] ?? (response?.status === 429 ? "too_many_attempts" : "unavailable");
  // The code only: messages can repeat what the user typed.
  if (failure === "unavailable") console.error("auth: unexpected answer", response?.status ?? "none", code);
  return { ok: false, failure };
}
