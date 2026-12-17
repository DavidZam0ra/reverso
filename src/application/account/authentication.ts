import type { AuthGateway, AuthResult, Credentials, SessionCookie } from "@/application/ports/auth-gateway";
import type { RateLimit, RateLimiter } from "@/application/ports/rate-limiter";

/** Amplify limits requests per address, but has no limit per account: these stop password guessing. */
export const SIGN_IN_LIMIT: RateLimit = { action: "sign-in", maxHits: 10, windowSeconds: 15 * 60 };
export const AUTH_EMAIL_LIMIT: RateLimit = { action: "auth-email", maxHits: 5, windowSeconds: 60 * 60 };

const TOO_MANY_ATTEMPTS = { ok: false, failure: "too_many_attempts" } as const;

export class Authentication {
  constructor(
    private readonly gateway: AuthGateway,
    private readonly rateLimiter: RateLimiter,
  ) {}

  async signUp(credentials: Credentials, verifiedUrl: string): Promise<AuthResult> {
    if (!(await this.rateLimiter.allow(AUTH_EMAIL_LIMIT, credentials.email))) return TOO_MANY_ATTEMPTS;
    return this.gateway.signUp(credentials, verifiedUrl);
  }

  async signIn(credentials: Credentials, verifiedUrl: string): Promise<AuthResult<SessionCookie>> {
    if (!(await this.rateLimiter.allow(SIGN_IN_LIMIT, credentials.email))) return TOO_MANY_ATTEMPTS;
    return this.gateway.signIn(credentials, verifiedUrl);
  }

  async requestPasswordReset(email: string, resetUrl: string): Promise<AuthResult> {
    if (!(await this.rateLimiter.allow(AUTH_EMAIL_LIMIT, email))) return TOO_MANY_ATTEMPTS;
    return this.gateway.requestPasswordReset(email, resetUrl);
  }
}
