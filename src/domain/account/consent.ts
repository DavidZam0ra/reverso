/**
 * Version of the privacy policy users accept today. Raise it when the text at /privacidad changes:
 * everyone is then asked to accept it again.
 */
export const CURRENT_POLICY_VERSION = "2026-12-borrador-2";

/** Without these two there is no legal basis to keep training and health data. */
export const REQUIRED_CONSENT_KINDS = ["privacy_policy", "health_data"] as const;

export interface Consent {
  readonly kind: string;
  readonly version: string;
  readonly revokedAt: string | null;
}

export function hasRequiredConsents(consents: readonly Consent[], version = CURRENT_POLICY_VERSION): boolean {
  return REQUIRED_CONSENT_KINDS.every((kind) =>
    consents.some((consent) => consent.kind === kind && consent.version === version && consent.revokedAt === null),
  );
}
