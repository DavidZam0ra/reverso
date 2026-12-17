import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { accountsOf, authGateway } from "@/app/composition";
import type { AuthenticatedUser, AuthResult, SessionCookie } from "@/application/ports/auth-gateway";
import { hasRequiredConsents } from "@/domain/account/consent";
import { isSessionCookieName, sessionCookieOptions } from "@/infrastructure/auth/session-cookie";
import { CONSENT_PATH, SIGN_IN_PATH } from "./routes";

async function readSession(): Promise<Pick<SessionCookie, "name" | "value"> | undefined> {
  return (await cookies()).getAll().find(({ name, value }) => isSessionCookieName(name) && value !== "");
}

export async function startSession({ name, value, maxAgeSeconds }: SessionCookie): Promise<void> {
  (await cookies()).set(name, value, sessionCookieOptions(name, maxAgeSeconds));
}

/** Ends the session on the backend too, so a copied cookie stops working. */
export async function endSession(): Promise<void> {
  const session = await readSession();
  if (!session) return;
  await authGateway.signOut(session);
  await forgetSession();
}

export async function forgetSession(): Promise<void> {
  const session = await readSession();
  // A __Host- cookie is only cleared with the same attributes it was set with.
  if (session) (await cookies()).set(session.name, "", sessionCookieOptions(session.name, 0));
}

/** The user of this request, asked to the backend once per request. */
export const getUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const session = await readSession();
  return session ? authGateway.authenticate(session) : null;
});

export const hasAccepted = cache(async (user: AuthenticatedUser): Promise<boolean> =>
  hasRequiredConsents(await accountsOf(user).listConsents()),
);

/** For route handlers, which answer with a status instead of a redirect. */
export async function getAccount(): Promise<AuthenticatedUser | null> {
  const user = await getUser();
  return user && (await hasAccepted(user)) ? user : null;
}

export async function hasPassword(): Promise<boolean> {
  const session = await readSession();
  return session ? authGateway.hasPassword(session) : false;
}

export async function confirmPassword(password: string): Promise<AuthResult> {
  const session = await readSession();
  return session ? authGateway.confirmPassword(session, password) : { ok: false, failure: "invalid_credentials" };
}

/** For the consent screen only: signed in, with or without consent. */
export async function requireUser(): Promise<AuthenticatedUser> {
  return (await getUser()) ?? redirect(SIGN_IN_PATH);
}

/** Every private page and server action starts here: proxy.ts only looks at whether a cookie exists. */
export async function requireAccount(): Promise<AuthenticatedUser> {
  const user = await requireUser();
  if (!(await hasAccepted(user))) redirect(CONSENT_PATH);
  return user;
}
