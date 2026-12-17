import type { Consent } from "@/domain/account/consent";

/** Account data of the signed-in user. Every call runs under that user's row level security. */
export interface AccountRepository {
  listConsents(): Promise<Consent[]>;
  /** Creates the profile, and with it the free subscription. Does nothing when it exists. */
  ensureProfile(): Promise<void>;
  acceptConsents(kinds: readonly string[], version: string): Promise<void>;
}
