import { createHash, timingSafeEqual } from "node:crypto";

const MIN_SECRET_LENGTH = 32;

/**
 * True when the request carries `Authorization: Bearer <expectedSecret>`.
 * Hashing both sides first gives equal-length buffers, so the comparison takes
 * constant time whatever the length of the received value.
 * A missing or short configured secret rejects every request.
 */
export function hasValidCronSecret(authorizationHeader: string | null, expectedSecret: string | undefined): boolean {
  if (!expectedSecret || expectedSecret.length < MIN_SECRET_LENGTH) return false;
  if (!authorizationHeader?.startsWith("Bearer ")) return false;

  const received = createHash("sha256").update(authorizationHeader.slice("Bearer ".length)).digest();
  const expected = createHash("sha256").update(expectedSecret).digest();
  return timingSafeEqual(received, expected);
}
