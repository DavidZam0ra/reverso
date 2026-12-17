import "server-only";
import { cookies } from "next/headers";

const NAME = "reverso.google_state";
const MAX_AGE_SECONDS = 10 * 60;

/** Ties the flow to this browser: without it, someone could sign a victim in to another account. */
export async function keepGoogleState(state: string, isSecure: boolean): Promise<void> {
  (await cookies()).set(NAME, state, {
    httpOnly: true,
    secure: isSecure,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

/** Single use. */
export async function takeGoogleState(): Promise<string | null> {
  const store = await cookies();
  const state = store.get(NAME)?.value;
  if (state) store.delete(NAME);
  return state ?? null;
}
