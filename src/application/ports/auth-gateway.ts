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

/** A sign-in with Google that has started. Only the browser that keeps `state` can finish it. */
export interface GoogleSignInStart {
  readonly url: string;
  readonly state: string;
}

export interface AuthGateway {
  /** Succeeds for an address that already has an account too, so nobody can find out who uses the app. */
  signUp(credentials: Credentials, verifiedUrl: string): Promise<AuthResult>;
  /** An unconfirmed address is refused and gets a new link, which ends in `verifiedUrl`. */
  signIn(credentials: Credentials, verifiedUrl: string): Promise<AuthResult<SessionCookie>>;
  signOut(session: Pick<SessionCookie, "name" | "value">): Promise<void>;
  /** Null when the session has ended. Throws when the backend cannot answer. */
  authenticate(session: Pick<SessionCookie, "name" | "value">): Promise<AuthenticatedUser | null>;
  /** False for an account that only signs in with Google. Throws when the backend cannot answer. */
  hasPassword(session: Pick<SessionCookie, "name" | "value">): Promise<boolean>;
  /** Asks for the password again before something that cannot be undone. */
  confirmPassword(session: Pick<SessionCookie, "name" | "value">, password: string): Promise<AuthResult>;
  /** Whether the backend has Google configured. False when it cannot answer. */
  isGoogleAvailable(): Promise<boolean>;
  /** `origin` is this app's: Google's answer comes back to its root. */
  startGoogleSignIn(origin: string): Promise<AuthResult<GoogleSignInStart>>;
  finishGoogleSignIn(handle: string, state: string): Promise<AuthResult<SessionCookie>>;
  requestPasswordReset(email: string, resetUrl: string): Promise<AuthResult>;
  resetPassword(token: string, newPassword: string): Promise<AuthResult>;
}
