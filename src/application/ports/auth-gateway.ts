/** The session as the browser keeps it: an HttpOnly cookie that page scripts cannot read. */
export interface SessionCookie {
  readonly name: string;
  readonly value: string;
  readonly maxAgeSeconds: number;
}

/** The signed-in user of one request. `accessToken` is short-lived and never leaves the server. */
export interface AuthenticatedUser {
  readonly id: string;
  readonly email: string;
  readonly accessToken: string;
}

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

export type AuthFailure =
  | "invalid_credentials"
  | "email_not_verified"
  | "invalid_token"
  | "rejected_password"
  | "too_many_attempts"
  | "unavailable";

export type AuthResult<T = undefined> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: AuthFailure };

export interface AuthGateway {
  /** Succeeds for an address that already has an account too, so nobody can find out who uses the app. */
  signUp(credentials: Credentials, verifiedUrl: string): Promise<AuthResult>;
  /** An unconfirmed address is refused and gets a new link, which ends in `verifiedUrl`. */
  signIn(credentials: Credentials, verifiedUrl: string): Promise<AuthResult<SessionCookie>>;
  signOut(session: Pick<SessionCookie, "name" | "value">): Promise<void>;
  /** Null when the session has ended. Throws when the backend cannot answer. */
  authenticate(session: Pick<SessionCookie, "name" | "value">): Promise<AuthenticatedUser | null>;
  requestPasswordReset(email: string, resetUrl: string): Promise<AuthResult>;
  resetPassword(token: string, newPassword: string): Promise<AuthResult>;
}
