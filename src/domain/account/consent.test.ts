import { describe, expect, it } from "vitest";
import { CURRENT_POLICY_VERSION, hasRequiredConsents, REQUIRED_CONSENT_KINDS } from "./consent";

const accepted = REQUIRED_CONSENT_KINDS.map((kind) => ({ kind, version: CURRENT_POLICY_VERSION, revokedAt: null }));

describe("hasRequiredConsents", () => {
  it("needs every required kind", () => {
    expect(hasRequiredConsents([])).toBe(false);
    expect(hasRequiredConsents(accepted.slice(1))).toBe(false);
    expect(hasRequiredConsents(accepted)).toBe(true);
  });

  it("asks again when the policy changes", () => {
    expect(hasRequiredConsents(accepted, "next-version")).toBe(false);
  });

  it("does not count a revoked consent", () => {
    expect(hasRequiredConsents(accepted.map((consent) => ({ ...consent, revokedAt: "2026-12-17T10:00:00Z" })))).toBe(false);
  });
});
