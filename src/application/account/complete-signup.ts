import type { AccountRepository } from "@/application/ports/account-repository";
import { CURRENT_POLICY_VERSION, REQUIRED_CONSENT_KINDS } from "@/domain/account/consent";

/**
 * Last step of signing up, for email and Google alike. The profile goes first: the consents open the
 * app, so an account that gets in always has one. Safe to repeat after a failure halfway.
 */
export async function completeSignup(accounts: AccountRepository): Promise<void> {
  await accounts.ensureProfile();
  await accounts.acceptConsents(REQUIRED_CONSENT_KINDS, CURRENT_POLICY_VERSION);
}
