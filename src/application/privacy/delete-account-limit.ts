import type { RateLimit } from "@/application/ports/rate-limiter";

/** Stops someone with an open session from guessing the password. */
export const DELETE_ACCOUNT_LIMIT: RateLimit = { action: "delete-account", maxHits: 5, windowSeconds: 15 * 60 };
